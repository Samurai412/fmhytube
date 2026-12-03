import crypto from "node:crypto";

/**
 * suntube Watch Party Engine (Zero-dependency native WebSocket & Room Manager)
 * Enforces:
 * 1. Curated Enforcement (only videos in catalog can be played/queued)
 * 2. Server-Authoritative State (canonical time = lastKnownTime + elapsed)
 * 3. Host-Authoritative Playback (host controls play/pause/seek)
 * 4. Drift Heartbeat (every 4s)
 * 5. Host Migration on disconnect
 */

export function isSocketAlive(socket) {
  if (!socket) return false;
  if (typeof socket.readyState === "number") {
    return socket.readyState === 1; // WebSocket.OPEN
  }
  return !socket.destroyed && socket.writable;
}

export function sendWs(socket, text) {
  if (!socket || !isSocketAlive(socket)) return;
  const payload = typeof text === "string" ? text : JSON.stringify(text);
  if (typeof socket.send === "function") {
    try {
      socket.send(payload);
    } catch (_) {}
  } else if (typeof socket.write === "function") {
    sendWsText(socket, payload);
  }
}

export function getPusherConfig(env = null) {
  const src = env || (typeof process !== "undefined" ? process.env : {}) || {};
  return {
    appId: src.PUSHER_APP_ID || "",
    key: src.PUSHER_KEY || "",
    secret: src.PUSHER_SECRET || "",
    cluster: src.PUSHER_CLUSTER || "eu",
  };
}

export const PUSHER_CONFIG = getPusherConfig();

export async function triggerPusherEvent(channel, eventName, eventData, pusherConfig = null) {
  try {
    const { appId, key, secret, cluster } = pusherConfig || getPusherConfig();
    if (!appId || !key || !secret) return false;
    const body = JSON.stringify({
      name: eventName,
      channel,
      data: typeof eventData === "string" ? eventData : JSON.stringify(eventData),
    });

    const bodyMd5 = crypto.createHash("md5").update(body).digest("hex");
    const authTimestamp = Math.floor(Date.now() / 1000);
    const queryString = `auth_key=${key}&auth_timestamp=${authTimestamp}&auth_version=1.0&body_md5=${bodyMd5}`;
    const signData = `POST\n/apps/${appId}/events\n${queryString}`;
    const authSignature = crypto.createHmac("sha256", secret).update(signData).digest("hex");

    const url = `https://api-${cluster}.pusher.com/apps/${appId}/events?${queryString}&auth_signature=${authSignature}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
    });
    if (!res.ok) {
      console.error("[Pusher Trigger Failed]", res.status, await res.text());
    } else {
      console.log("[Pusher Trigger OK]", eventName, "on", channel);
    }
    return res.ok;
  } catch (err) {
    console.error("[Pusher Trigger Error]", err);
    return false;
  }
}

export class PartyManager {
  constructor(videoValidator, recommendationFetcher, pusherConfig = null) {
    this.videoValidator = videoValidator || (async () => true);
    this.recommendationFetcher = recommendationFetcher || (async () => []);
    this.pusherConfig = pusherConfig || getPusherConfig();
    this.rooms = new Map(); // roomId -> Room
    this.socketToRoom = new Map(); // socket -> { roomId, userId }
    this.startHeartbeat();
  }

  async fetchRecommendations(room) {
    if (!room) return [];
    try {
      const historyIds = room.history || [];
      const recs = await this.recommendationFetcher(room.currentVideoId, historyIds);
      room.recommendations = (recs || []).map((v) => ({
        id: v.id,
        title: v.title,
        channel: v.channel,
        thumb: v.thumb || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
        duration: v.duration || 0,
        category: v.category || "",
        votes: [],
      }));
    } catch {
      room.recommendations = room.recommendations || [];
    }
    return room.recommendations;
  }

  getCurrentPlaybackTime(room) {
    if (!room || !room.isPlaying) {
      return room ? room.lastKnownTime : 0;
    }
    const elapsedSeconds = (Date.now() - room.lastUpdatedAt) / 1000;
    return room.lastKnownTime + elapsedSeconds;
  }

  createRoomId() {
    const chars = "abcdefghjkmnpqrstuvwxyz23456789";
    let id = "";
    for (let i = 0; i < 6; i++) {
      id += chars[Math.floor(Math.random() * chars.length)];
    }
    return id;
  }

  getRoom(roomId) {
    if (!roomId) return null;
    return this.rooms.get(roomId.toLowerCase().trim()) || null;
  }

  async broadcastToRoom(roomId, message, excludeSocket = null) {
    const room = this.getRoom(roomId);
    if (!room) return;
    const text = typeof message === "string" ? message : JSON.stringify(message);
    for (const [s, participant] of room.participants.entries()) {
      if (s !== excludeSocket && isSocketAlive(s)) {
        sendWs(s, text);
      }
    }
    try {
      const eventObj = typeof message === "string" ? JSON.parse(message) : message;
      const eventName = eventObj.type || "party:event";
      await triggerPusherEvent(`party-${room.roomId}`, eventName, eventObj, this.pusherConfig);
    } catch (_) {}
  }

  async joinRoom(socket, { roomId, userId, username, initialVideoId }) {
    roomId = (roomId || this.createRoomId()).toLowerCase().trim();
    userId = userId || `user_${Math.random().toString(36).slice(2, 9)}`;
    username = (username || "Curator").trim().slice(0, 24);

    let room = this.rooms.get(roomId);
    let isHost = false;

    if (!room) {
      // Validate initial video if provided
      const valid = initialVideoId ? await this.videoValidator(initialVideoId) : true;
      if (!valid) {
        sendWs(socket, { type: "party:error", message: "Video is not in the curated directory." });
        return;
      }

      room = {
        roomId,
        hostUserId: userId,
        hostSocket: socket,
        currentVideoId: initialVideoId || null,
        isPlaying: false,
        lastKnownTime: 0,
        lastUpdatedAt: Date.now(),
        participants: new Map(), // socket -> { userId, username, isHost }
        queue: [],
        history: initialVideoId ? [initialVideoId] : [],
        recommendations: [],
        votes: {},
        createdAt: Date.now(),
      };
      this.rooms.set(roomId, room);
      isHost = true;
      await this.fetchRecommendations(room);
    } else {
      const isHostAlive = room.hostSocket && isSocketAlive(room.hostSocket);
      if (room.hostUserId === userId && (!isHostAlive || room.hostSocket === socket)) {
        room.hostSocket = socket;
        isHost = true;
      } else if (room.participants.size === 0) {
        room.hostUserId = userId;
        room.hostSocket = socket;
        isHost = true;
      } else {
        isHost = false;
      }
    }

    room.participants.set(socket, { userId, username, isHost });
    this.socketToRoom.set(socket, { roomId, userId });

    const participantList = Array.from(room.participants.values()).map((p) => ({
      userId: p.userId,
      username: p.username,
      isHost: p.isHost,
    }));

    // Send full sync state to the new joiner
    sendWs(socket, {
      type: "party:sync_state",
      roomId: room.roomId,
      videoId: room.currentVideoId,
      isPlaying: room.isPlaying,
      playbackTime: this.getCurrentPlaybackTime(room),
      queue: room.queue,
      isHost,
      hostUserId: room.hostUserId,
      participants: participantList,
      recommendations: room.recommendations || [],
      votes: room.votes || {},
      serverTime: Date.now(),
    });

    // Notify others
    this.broadcastToRoom(roomId, {
      type: "party:participants",
      participants: participantList,
    });

    this.broadcastToRoom(roomId, {
      type: "party:chat",
      id: `sys_${Date.now()}`,
      sender: "System",
      text: `${username} joined the party.`,
      isSystem: true,
      timestamp: Date.now(),
    });
  }

  handlePlaybackAction(socket, { roomId, action, currentTime }) {
    const room = this.getRoom(roomId);
    if (!room) return;
    const meta = room.participants.get(socket);
    if (!meta) return;

    // Collaborative by default: any participant can pause, play, or seek
    if (room.controlMode === "host_only" && !meta.isHost) {
      return;
    }

    const t = Math.max(0, Number(currentTime) || 0);
    room.lastKnownTime = t;
    room.lastUpdatedAt = Date.now();

    if (action === "play") room.isPlaying = true;
    else if (action === "pause") room.isPlaying = false;
    else if (action === "seek") {
      // seek can remain playing or paused depending on room state
    }

    // Broadcast to everyone EXCEPT the sender socket
    this.broadcastToRoom(roomId, {
      type: "party:playback_action",
      action: room.isPlaying ? "play" : "pause",
      playbackTime: room.lastKnownTime,
      serverTime: room.lastUpdatedAt,
      senderId: meta.userId,
      sender: meta.username,
    }, socket);
  }

  async handleChangeVideo(socket, { roomId, videoId }) {
    const room = this.getRoom(roomId);
    if (!room) return;
    const meta = room.participants.get(socket);
    if (!meta) return;

    if (room.controlMode === "host_only" && !meta.isHost) return;

    if (!videoId || typeof videoId !== "string") return;

    // Curated validation
    const valid = await this.videoValidator(videoId);
    if (!valid) {
      sendWs(socket, {
        type: "party:error",
        message: "Video is not from an approved curated channel.",
      });
      return;
    }

    room.currentVideoId = videoId;
    room.lastKnownTime = 0;
    room.lastUpdatedAt = Date.now();
    room.isPlaying = true;
    room.history = room.history || [];
    if (!room.history.includes(videoId)) {
      room.history.push(videoId);
      if (room.history.length > 50) room.history.shift();
    }

    if (room.votes && room.votes[videoId]) {
      delete room.votes[videoId];
      this.broadcastToRoom(roomId, {
        type: "party:votes",
        votes: room.votes,
      });
    }

    await this.fetchRecommendations(room);

    // Broadcast to everyone including sender
    this.broadcastToRoom(roomId, {
      type: "party:video_changed",
      videoId: room.currentVideoId,
      playbackTime: 0,
      isPlaying: true,
      serverTime: room.lastUpdatedAt,
      recommendations: room.recommendations,
      senderId: meta.userId,
      sender: meta.username,
    });

    this.broadcastToRoom(roomId, {
      type: "party:chat",
      id: `sys_${Date.now()}`,
      sender: "System",
      text: `${meta.username} loaded next curated video.`,
      isSystem: true,
      timestamp: Date.now(),
    });
  }

  handleVoteNext(socket, { roomId, videoId, title }) {
    const room = this.getRoom(roomId);
    if (!room || !videoId) return;
    const meta = room.participants.get(socket);
    if (!meta) return;

    room.votes = room.votes || {};
    if (!room.votes[videoId]) {
      room.votes[videoId] = {
        videoId,
        title: (title || "Curated Video").trim().slice(0, 100),
        votes: [],
      };
    }

    const voteEntry = room.votes[videoId];
    if (title && voteEntry.title === "Curated Video") {
      voteEntry.title = (title || "Curated Video").trim().slice(0, 100);
    }

    const idx = voteEntry.votes.indexOf(meta.userId);
    let action = "voted";
    if (idx !== -1) {
      voteEntry.votes.splice(idx, 1);
      action = "unvoted";
      if (voteEntry.votes.length === 0) {
        delete room.votes[videoId];
      }
    } else {
      voteEntry.votes.push(meta.userId);
      action = "voted";
    }

    // Broadcast live votes map and notification event to all room participants
    this.broadcastToRoom(roomId, {
      type: "party:votes",
      votes: room.votes,
      voteUpdate: {
        videoId,
        title: voteEntry.title,
        voteCount: voteEntry.votes ? voteEntry.votes.length : 0,
        action,
        senderId: meta.userId,
        senderName: meta.username,
      },
    });

    if (action === "voted") {
      this.broadcastToRoom(roomId, {
        type: "party:chat",
        id: `sys_vote_${Date.now()}`,
        sender: "System",
        text: `🗳️ ${meta.username} voted for "${voteEntry.title}".`,
        isSystem: true,
        timestamp: Date.now(),
      });
    }
  }

  handleChat(socket, { roomId, text }) {
    const room = this.getRoom(roomId);
    if (!room) return;
    const meta = room.participants.get(socket);
    if (!meta) return;

    const clean = String(text || "").trim().slice(0, 320);
    if (!clean) return;

    this.broadcastToRoom(roomId, {
      type: "party:chat",
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: meta.userId,
      sender: meta.username,
      isHost: meta.userId === room.hostUserId,
      text: clean,
      timestamp: Date.now(),
    });
  }

  handleDisconnect(socket) {
    const mapping = this.socketToRoom.get(socket);
    if (!mapping) return;
    this.socketToRoom.delete(socket);

    const { roomId, userId } = mapping;
    const room = this.rooms.get(roomId);
    if (!room) return;

    const leavingUser = room.participants.get(socket);
    room.participants.delete(socket);

    const remainingSockets = Array.from(room.participants.keys());
    if (remainingSockets.length === 0) {
      // Room empty — delete after 2 minutes grace
      setTimeout(() => {
        const check = this.rooms.get(roomId);
        if (check && check.participants.size === 0) {
          this.rooms.delete(roomId);
        }
      }, 120000);
      return;
    }

    // If host disconnected, promote next participant
    let promotedName = "";
    if (room.hostSocket === socket) {
      const nextSocket = remainingSockets[0];
      const nextUser = room.participants.get(nextSocket);
      if (nextUser) {
        room.hostSocket = nextSocket;
        room.hostUserId = nextUser.userId;
        nextUser.isHost = true;
        promotedName = nextUser.username;
        sendWs(nextSocket, { type: "party:promoted_to_host" });
      }
    }

    const participantList = Array.from(room.participants.values()).map((p) => ({
      userId: p.userId,
      username: p.username,
      isHost: p.isHost,
    }));

    this.broadcastToRoom(roomId, {
      type: "party:participants",
      participants: participantList,
    });

    if (leavingUser) {
      this.broadcastToRoom(roomId, {
        type: "party:chat",
        id: `sys_${Date.now()}`,
        sender: "System",
        text: promotedName
          ? `${leavingUser.username} left. ${promotedName} is now the host.`
          : `${leavingUser.username} left the party.`,
        isSystem: true,
        timestamp: Date.now(),
      });
    }
  }

  startHeartbeat() {
    setInterval(() => {
      for (const [roomId, room] of this.rooms.entries()) {
        if (room.isPlaying && room.participants.size > 1) {
          const playbackTime = this.getCurrentPlaybackTime(room);
          this.broadcastToRoom(roomId, {
            type: "party:heartbeat",
            playbackTime,
            isPlaying: room.isPlaying,
            serverTime: Date.now(),
          }, room.hostSocket);
        }
      }
    }, 4000);
  }
}

/**
 * RFC 6455 Frame Helpers
 */
export function sendWsText(socket, text) {
  if (!socket || socket.destroyed || !socket.writable) return;
  try {
    const payload = Buffer.from(text, "utf8");
    const len = payload.length;
    let header;
    if (len < 126) {
      header = Buffer.from([0x81, len]);
    } else if (len <= 65535) {
      header = Buffer.alloc(4);
      header[0] = 0x81;
      header[1] = 126;
      header.writeUInt16BE(len, 2);
    } else {
      header = Buffer.alloc(10);
      header[0] = 0x81;
      header[1] = 127;
      header.writeBigUInt64BE(BigInt(len), 2);
    }
    socket.write(Buffer.concat([header, payload]));
  } catch (_) {}
}

export function parseWsFrames(buffer) {
  const frames = [];
  let offset = 0;

  while (offset + 2 <= buffer.length) {
    const byte0 = buffer[offset];
    const byte1 = buffer[offset + 1];
    const opcode = byte0 & 0x0f;
    const isMasked = (byte1 & 0x80) !== 0;
    let payloadLen = byte1 & 0x7f;
    let headerLen = 2;

    if (payloadLen === 126) {
      if (offset + 4 > buffer.length) break;
      payloadLen = buffer.readUInt16BE(offset + 2);
      headerLen = 4;
    } else if (payloadLen === 127) {
      if (offset + 10 > buffer.length) break;
      payloadLen = Number(buffer.readBigUInt64BE(offset + 2));
      headerLen = 10;
    }

    let maskKey = null;
    if (isMasked) {
      if (offset + headerLen + 4 > buffer.length) break;
      maskKey = buffer.subarray(offset + headerLen, offset + headerLen + 4);
      headerLen += 4;
    }

    if (offset + headerLen + payloadLen > buffer.length) break;

    const rawPayload = buffer.subarray(offset + headerLen, offset + headerLen + payloadLen);
    const unmasked = Buffer.alloc(payloadLen);
    for (let i = 0; i < payloadLen; i++) {
      unmasked[i] = isMasked ? rawPayload[i] ^ maskKey[i % 4] : rawPayload[i];
    }

    frames.push({ opcode, payload: unmasked });
    offset += headerLen + payloadLen;
  }

  return { frames, remaining: buffer.subarray(offset) };
}

/**
 * Attach WebSocket Upgrade Handler to Node HTTP Server
 */
export function attachPartyServer(httpServer, videoValidator, recommendationFetcher) {
  const party = new PartyManager(videoValidator, recommendationFetcher);

  httpServer.on("upgrade", (req, socket, head) => {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (url.pathname !== "/api/party/ws") {
      socket.destroy();
      return;
    }

    const key = req.headers["sec-websocket-key"];
    if (!key) {
      socket.destroy();
      return;
    }

    const acceptKey = crypto
      .createHash("sha1")
      .update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11")
      .digest("base64");

    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\n" +
      "Upgrade: websocket\r\n" +
      "Connection: Upgrade\r\n" +
      "Sec-WebSocket-Accept: " + acceptKey + "\r\n\r\n"
    );

    let buf = Buffer.alloc(0);

    socket.on("data", (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      const { frames, remaining } = parseWsFrames(buf);
      buf = remaining;

      for (const frame of frames) {
        if (frame.opcode === 0x08) {
          // Close frame
          socket.end();
          party.handleDisconnect(socket);
          return;
        }
        if (frame.opcode === 0x09) {
          // Ping frame -> Pong
          socket.write(Buffer.from([0x8a, 0x00]));
          continue;
        }
        if (frame.opcode === 0x01) {
          // Text frame
          try {
            const data = JSON.parse(frame.payload.toString("utf8"));
            if (data.type === "party:join") party.joinRoom(socket, data);
            else if (data.type === "party:action") party.handlePlaybackAction(socket, data);
            else if (data.type === "party:change_video") party.handleChangeVideo(socket, data);
            else if (data.type === "party:vote_next") party.handleVoteNext(socket, data);
            else if (data.type === "party:chat") party.handleChat(socket, data);
          } catch (_) {}
        }
      }
    });

    socket.on("close", () => party.handleDisconnect(socket));
    socket.on("error", () => party.handleDisconnect(socket));
  });

  return party;
}

export async function processPartyJoin(partyManager, { roomId, userId, username, initialVideoId, algorithm }) {
  const isExplicitJoin = Boolean(roomId && roomId.trim());
  const cleanRoomId = (roomId || partyManager.createRoomId()).toLowerCase().trim();
  userId = userId || `user_${Math.random().toString(36).slice(2, 9)}`;
  username = (username || "Curator").trim().slice(0, 24);

  let room = partyManager.getRoom(cleanRoomId);
  if (!room && typeof partyManager.loadRoomFromDb === "function") {
    room = await partyManager.loadRoomFromDb(cleanRoomId);
    if (room) partyManager.rooms.set(cleanRoomId, room);
  }

  // Reject invalid room codes when user explicitly tried to join
  if (!room && isExplicitJoin) {
    return { error: `Room "${cleanRoomId.toUpperCase()}" not found. Check the code or start a new party.` };
  }

  let isHost = false;

  if (!room) {
    const valid = initialVideoId ? await partyManager.videoValidator(initialVideoId) : true;
    if (!valid) {
      return { error: "Video is not in the curated directory." };
    }

    room = {
      roomId: cleanRoomId,
      hostUserId: userId,
      hostSocket: null,
      currentVideoId: initialVideoId || null,
      isPlaying: false,
      lastKnownTime: 0,
      lastUpdatedAt: Date.now(),
      participants: new Map(),
      queue: [],
      history: initialVideoId ? [initialVideoId] : [],
      recommendations: [],
      votes: {},
      roomBoosts: {},
      createdAt: Date.now(),
    };
    partyManager.rooms.set(cleanRoomId, room);
    isHost = true;
    await partyManager.fetchRecommendations(room);
  } else {
    isHost = room.hostUserId === userId || room.participants.size === 0;
    if (isHost) room.hostUserId = userId;
  }

  room.participants.set(userId, { userId, username, isHost, algorithm: algorithm || null });

  // Calculate combined room algorithm boosts across all participants
  const roomBoosts = {};
  for (const p of room.participants.values()) {
    if (p.algorithm && typeof p.algorithm === "object") {
      const b = p.algorithm.boosts || {};
      for (const catKey of Object.keys(b)) {
        if (b[catKey]) roomBoosts[catKey] = (roomBoosts[catKey] || 0) + 1;
      }
    }
  }
  room.roomBoosts = roomBoosts;

  if (typeof partyManager.saveRoomToDb === "function") {
    try {
      await partyManager.saveRoomToDb(room);
    } catch (_) {}
  }

  const participantList = Array.from(room.participants.values()).map((p) => ({
    userId: p.userId,
    username: p.username,
    isHost: p.isHost,
  }));

  const syncState = {
    type: "party:sync_state",
    roomId: room.roomId,
    videoId: room.currentVideoId,
    isPlaying: room.isPlaying,
    playbackTime: partyManager.getCurrentPlaybackTime(room),
    queue: room.queue,
    isHost,
    hostUserId: room.hostUserId,
    participants: participantList,
    recommendations: room.recommendations || [],
    votes: room.votes || {},
    category: room.category || "",
    roomBoosts: room.roomBoosts || {},
    serverTime: Date.now(),
  };

  // Broadcast to other room members before returning so Cloudflare Workers doesn't cancel Pusher fetch
  if (room.participants.size > 1) {
    await Promise.allSettled([
      partyManager.broadcastToRoom(cleanRoomId, {
        type: "party:participants",
        participants: participantList,
        roomBoosts: room.roomBoosts || {},
      }),
      partyManager.broadcastToRoom(cleanRoomId, {
        type: "party:chat",
        id: `sys_${Date.now()}`,
        sender: "System",
        text: `${username} joined the party.`,
        isSystem: true,
        timestamp: Date.now(),
      }),
    ]);
  }

  return syncState;
}

export async function processPartyEvent(partyManager, data) {
  const { type, roomId, userId, username } = data;
  const cleanRoomId = (roomId || "").toLowerCase().trim();
  let room = partyManager.getRoom(cleanRoomId);
  if (!room && typeof partyManager.loadRoomFromDb === "function") {
    room = await partyManager.loadRoomFromDb(cleanRoomId);
    if (room) partyManager.rooms.set(cleanRoomId, room);
  }
  if (!room) return { error: "Room not found" };

  async function persistRoom() {
    if (typeof partyManager.saveRoomToDb === "function") {
      try {
        if (room.participants.size === 0) {
          if (typeof partyManager.deleteRoomFromDb === "function") {
            await partyManager.deleteRoomFromDb(cleanRoomId);
          }
        } else {
          await partyManager.saveRoomToDb(room);
        }
      } catch (_) {}
    }
  }

  if (type === "party:action") {
    const { action, currentTime } = data;
    const t = Math.max(0, Number(currentTime) || 0);
    room.lastKnownTime = t;
    room.lastUpdatedAt = Date.now();
    if (action === "play") room.isPlaying = true;
    else if (action === "pause") room.isPlaying = false;

    await persistRoom();

    await partyManager.broadcastToRoom(cleanRoomId, {
      type: "party:playback_action",
      action: room.isPlaying ? "play" : "pause",
      playbackTime: room.lastKnownTime,
      serverTime: room.lastUpdatedAt,
      senderId: userId,
      sender: username,
    });
    return { ok: true };
  }

  if (type === "party:change_video") {
    const { videoId } = data;
    if (!videoId) return { error: "Missing videoId" };
    const valid = await partyManager.videoValidator(videoId);
    if (!valid) return { error: "Video is not from an approved curated channel." };

    room.currentVideoId = videoId;
    room.lastKnownTime = 0;
    room.lastUpdatedAt = Date.now();
    room.isPlaying = true;
    room.history = room.history || [];
    if (!room.history.includes(videoId)) {
      room.history.push(videoId);
      if (room.history.length > 50) room.history.shift();
    }

    if (room.votes && room.votes[videoId]) {
      delete room.votes[videoId];
      await partyManager.broadcastToRoom(cleanRoomId, {
        type: "party:votes",
        votes: room.votes,
      });
    }

    await partyManager.fetchRecommendations(room);
    await persistRoom();

    await partyManager.broadcastToRoom(cleanRoomId, {
      type: "party:video_changed",
      videoId: room.currentVideoId,
      playbackTime: 0,
      isPlaying: true,
      serverTime: room.lastUpdatedAt,
      recommendations: room.recommendations,
      senderId: userId,
      sender: username,
    });

    await partyManager.broadcastToRoom(cleanRoomId, {
      type: "party:chat",
      id: `sys_${Date.now()}`,
      sender: "System",
      text: `${username || "Curator"} loaded next curated video.`,
      isSystem: true,
      timestamp: Date.now(),
    });
    return { ok: true };
  }

  if (type === "party:vote_next") {
    const { videoId, title } = data;
    if (!videoId) return { error: "Missing videoId" };

    room.votes = room.votes || {};
    if (!room.votes[videoId]) {
      room.votes[videoId] = {
        videoId,
        title: (title || "Curated Video").trim().slice(0, 100),
        votes: [],
      };
    }

    const voteEntry = room.votes[videoId];
    if (title && voteEntry.title === "Curated Video") {
      voteEntry.title = (title || "Curated Video").trim().slice(0, 100);
    }

    const idx = voteEntry.votes.indexOf(userId);
    let action = "voted";
    if (idx !== -1) {
      voteEntry.votes.splice(idx, 1);
      action = "unvoted";
      if (voteEntry.votes.length === 0) {
        delete room.votes[videoId];
      }
    } else {
      voteEntry.votes.push(userId);
      action = "voted";
    }

    await persistRoom();

    await partyManager.broadcastToRoom(cleanRoomId, {
      type: "party:votes",
      votes: room.votes,
      voteUpdate: {
        videoId,
        title: voteEntry.title,
        voteCount: voteEntry.votes ? voteEntry.votes.length : 0,
        action,
        senderId: userId,
        senderName: username,
      },
    });

    if (action === "voted") {
      await partyManager.broadcastToRoom(cleanRoomId, {
        type: "party:chat",
        id: `sys_vote_${Date.now()}`,
        sender: "System",
        text: `🗳️ ${username} voted for "${voteEntry.title}".`,
        isSystem: true,
        timestamp: Date.now(),
      });
    }
    return { ok: true };
  }

  if (type === "party:feed_filter") {
    const { category, categoryLabel } = data;
    room.category = category || "";
    await persistRoom();
    await partyManager.broadcastToRoom(cleanRoomId, {
      type: "party:feed_filter",
      category: room.category,
      categoryLabel: categoryLabel || "All",
      senderId: userId,
      sender: username,
    });
    return { ok: true };
  }

  if (type === "party:chat") {
    const { text, isHost } = data;
    if (!text) return { error: "Missing text" };
    const chatMsg = {
      type: "party:chat",
      id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sender: username || "Curator",
      senderId: userId,
      text: (text || "").trim().slice(0, 500),
      isHost: Boolean(isHost || room.hostUserId === userId),
      timestamp: Date.now(),
    };
    await partyManager.broadcastToRoom(cleanRoomId, chatMsg);
    return { ok: true };
  }

  if (type === "party:leave") {
    room.participants.delete(userId);
    let promotedName = null;
    if (room.hostUserId === userId) {
      const remaining = Array.from(room.participants.values());
      if (remaining.length === 0) {
        partyManager.rooms.delete(cleanRoomId);
        await persistRoom();
        return { ok: true };
      } else {
        const nextUser = remaining[0];
        room.hostUserId = nextUser.userId;
        nextUser.isHost = true;
        promotedName = nextUser.username;
        await triggerPusherEvent(`party-${cleanRoomId}`, "party:promoted_to_host", { userId: nextUser.userId }, partyManager.pusherConfig);
      }
    }

    await persistRoom();

    const participantList = Array.from(room.participants.values()).map((p) => ({
      userId: p.userId,
      username: p.username,
      isHost: p.isHost,
    }));

    await partyManager.broadcastToRoom(cleanRoomId, {
      type: "party:participants",
      participants: participantList,
    });

    await partyManager.broadcastToRoom(cleanRoomId, {
      type: "party:chat",
      id: `sys_${Date.now()}`,
      sender: "System",
      text: promotedName
        ? `${username || "Curator"} left. ${promotedName} is now the host.`
        : `${username || "Curator"} left the party.`,
      isSystem: true,
      timestamp: Date.now(),
    });
    return { ok: true };
  }

  return { error: "Unknown event type" };
}
