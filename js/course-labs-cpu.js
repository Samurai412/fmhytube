/* ==========================================================================
   suntube — Digital Logic, Architecture & CPU Interactive Lab Engine
   ========================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "suntube_cpu_lab_v1";

  const CHIP_DEFS = {
    IN: { label: "IN", inputs: [], outputs: ["OUT"], width: 1, category: "io" },
    OUT: { label: "OUT", inputs: ["IN"], outputs: [], width: 1, category: "io" },
    VCC: { label: "VCC (1)", inputs: [], outputs: ["OUT"], category: "power" },
    GND: { label: "GND (0)", inputs: [], outputs: ["OUT"], category: "power" },
    PULLUP: { label: "Pull-Up", inputs: ["IN"], outputs: ["OUT"], category: "power" },
    NMOS: { label: "NMOS", inputs: ["G", "S"], outputs: ["D"], category: "transistor" },
    NOT: { label: "NOT", inputs: ["A"], outputs: ["Y"], category: "gate" },
    NAND: { label: "NAND", inputs: ["A", "B"], outputs: ["Y"], category: "gate" },
    AND: { label: "AND", inputs: ["A", "B"], outputs: ["Y"], category: "gate" },
    OR: { label: "OR", inputs: ["A", "B"], outputs: ["Y"], category: "gate" },
    NOR: { label: "NOR", inputs: ["A", "B"], outputs: ["Y"], category: "gate" },
    XOR: { label: "XOR", inputs: ["A", "B"], outputs: ["Y"], category: "gate" },
    MUX2: { label: "2:1 MUX", inputs: ["D0", "D1", "S"], outputs: ["Y"], category: "routing" },
    DEC24: { label: "2:4 DEC", inputs: ["A1", "A0"], outputs: ["Y0", "Y1", "Y2", "Y3"], category: "routing" },
    TRI_BUF: { label: "TRI BUF", inputs: ["IN", "EN"], outputs: ["OUT"], category: "routing" },
    HALF_ADDER: { label: "Half Adder", inputs: ["A", "B"], outputs: ["S", "C"], category: "arith" },
    FULL_ADDER: { label: "Full Adder", inputs: ["A", "B", "CIN"], outputs: ["S", "COUT"], category: "arith" },
    ADD4: { label: "4b Adder", inputs: ["A", "B", "CIN"], outputs: ["S", "COUT"], bus: { A: 4, B: 4, S: 4 }, category: "arith" },
    ADDSUB4: { label: "4b Add/Sub", inputs: ["A", "B", "SUB"], outputs: ["S", "COUT"], bus: { A: 4, B: 4, S: 4 }, category: "arith" },
    ALU8: { label: "8b ALU", inputs: ["A", "B", "OP"], outputs: ["Y", "Z", "C", "N"], bus: { A: 8, B: 8, OP: 3, Y: 8 }, category: "arith" },
    SR_LATCH: { label: "SR Latch", inputs: ["S", "R"], outputs: ["Q", "QN"], category: "seq" },
    D_LATCH: { label: "D Latch", inputs: ["D", "EN"], outputs: ["Q", "QN"], category: "seq" },
    D_FF: { label: "D Flip-Flop", inputs: ["D", "CLK"], outputs: ["Q", "QN"], category: "seq" },
    REG8: { label: "8b Register", inputs: ["D", "LOAD", "CLK"], outputs: ["Q"], bus: { D: 8, Q: 8 }, category: "seq" },
    PC4: { label: "4b Counter", inputs: ["D", "CE", "LOAD", "CLK"], outputs: ["Q"], bus: { D: 4, Q: 4 }, category: "seq" },
    RAM16: { label: "16B RAM", inputs: ["ADDR", "DATA", "WE", "OE", "CLK"], outputs: ["OUT"], bus: { ADDR: 4, DATA: 8, OUT: 8 }, category: "seq" },
  };

  const CHIP_ORDER = [
    "NOT", "NAND", "AND", "OR", "XOR", "MUX2", "DEC24", "TRI_BUF",
    "HALF_ADDER", "FULL_ADDER", "ADD4", "ADDSUB4", "ALU8",
    "SR_LATCH", "D_LATCH", "D_FF", "REG8", "PC4", "RAM16",
  ];

  // =========================================================================
  // Persistent Chip Library & State Store
  // =========================================================================
  function loadLabStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlockedChips: Array.isArray(parsed.unlockedChips) ? parsed.unlockedChips : [],
          passedLabs: parsed.passedLabs && typeof parsed.passedLabs === "object" ? parsed.passedLabs : {},
          savedCircuits: parsed.savedCircuits && typeof parsed.savedCircuits === "object" ? parsed.savedCircuits : {},
        };
      }
    } catch {
      // ignore storage errors
    }
    return { unlockedChips: [], passedLabs: {}, savedCircuits: {} };
  }

  let labStore = loadLabStore();

  function saveLabStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(labStore));
    } catch {
      // ignore quota errors
    }
  }

  function unlockChips(lessonId, chipIds, onPassCb) {
    labStore.passedLabs[lessonId] = true;
    for (const id of chipIds || []) {
      if (!labStore.unlockedChips.includes(id)) {
        labStore.unlockedChips.push(id);
      }
    }
    saveLabStore();
    if (typeof onPassCb === "function") onPassCb(lessonId, chipIds || []);
  }

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtVal(v, width = 1) {
    if (v === "Z" || v === "X") return v;
    if (width === 1) return String(v === 1 || v === "1" ? 1 : 0);
    const n = Number(v) || 0;
    const hexDigits = Math.ceil(width / 4);
    return `0x${n.toString(16).toUpperCase().padStart(hexDigits, "0")}`;
  }

  function isHigh(v) {
    return v === 1 || v === "1";
  }

  function isLow(v) {
    return v === 0 || v === "0";
  }

  // =========================================================================
  // Digital Logic Simulation Engine (4-valued + bus + clocked sequential)
  // =========================================================================
  function resolveDrivers(drivers) {
    const active = drivers.filter((d) => d !== "Z" && d !== undefined && d !== null);
    if (active.length === 0) return "Z";
    if (active.includes("X")) return "X";

    // Handle weak pull-up ('W1') vs strong drivers
    const strong = active.filter((d) => d !== "W1");
    if (strong.length === 0) return 1;
    const first = strong[0];
    for (let i = 1; i < strong.length; i++) {
      if (strong[i] !== first) return "X";
    }
    return first;
  }

  function evalNode(node, inp, stateMap) {
    const t = node.type;
    if (t === "VCC") return { OUT: 1 };
    if (t === "GND") return { OUT: 0 };
    if (t === "PULLUP") {
      const i = inp.IN;
      if (i === undefined || i === "Z") return { OUT: 1 };
      return { OUT: i };
    }
    if (t === "NMOS") {
      const g = inp.G ?? 0;
      const s = inp.S ?? "Z";
      if (isHigh(g)) return { D: s };
      return { D: "Z" };
    }
    if (t === "NOT") {
      const a = inp.A ?? 0;
      if (a === "Z" || a === "X") return { Y: "X" };
      return { Y: isHigh(a) ? 0 : 1 };
    }
    if (t === "NAND") {
      const a = inp.A ?? 0;
      const b = inp.B ?? 0;
      if (isLow(a) || isLow(b)) return { Y: 1 };
      if (a === "Z" || a === "X" || b === "Z" || b === "X") return { Y: "X" };
      return { Y: 0 };
    }
    if (t === "AND") {
      const a = inp.A ?? 0;
      const b = inp.B ?? 0;
      if (isLow(a) || isLow(b)) return { Y: 0 };
      if (a === "Z" || a === "X" || b === "Z" || b === "X") return { Y: "X" };
      return { Y: 1 };
    }
    if (t === "OR") {
      const a = inp.A ?? 0;
      const b = inp.B ?? 0;
      if (isHigh(a) || isHigh(b)) return { Y: 1 };
      if (a === "Z" || a === "X" || b === "Z" || b === "X") return { Y: "X" };
      return { Y: 0 };
    }
    if (t === "NOR") {
      const a = inp.A ?? 0;
      const b = inp.B ?? 0;
      if (isHigh(a) || isHigh(b)) return { Y: 0 };
      if (a === "Z" || a === "X" || b === "Z" || b === "X") return { Y: "X" };
      return { Y: 1 };
    }
    if (t === "XOR") {
      const a = inp.A ?? 0;
      const b = inp.B ?? 0;
      if (a === "Z" || a === "X" || b === "Z" || b === "X") return { Y: "X" };
      return { Y: isHigh(a) !== isHigh(b) ? 1 : 0 };
    }
    if (t === "MUX2") {
      const s = inp.S ?? 0;
      const d0 = inp.D0 ?? 0;
      const d1 = inp.D1 ?? 0;
      if (s === "Z" || s === "X") return { Y: "X" };
      return { Y: isHigh(s) ? d1 : d0 };
    }
    if (t === "DEC24") {
      const a1 = isHigh(inp.A1 ?? 0) ? 1 : 0;
      const a0 = isHigh(inp.A0 ?? 0) ? 1 : 0;
      const idx = (a1 << 1) | a0;
      return {
        Y0: idx === 0 ? 1 : 0,
        Y1: idx === 1 ? 1 : 0,
        Y2: idx === 2 ? 1 : 0,
        Y3: idx === 3 ? 1 : 0,
      };
    }
    if (t === "TRI_BUF") {
      const en = inp.EN ?? 0;
      const data = inp.IN ?? 0;
      return { OUT: isHigh(en) ? data : "Z" };
    }
    if (t === "HALF_ADDER") {
      const a = isHigh(inp.A ?? 0) ? 1 : 0;
      const b = isHigh(inp.B ?? 0) ? 1 : 0;
      return { S: a ^ b, C: a & b };
    }
    if (t === "FULL_ADDER") {
      const a = isHigh(inp.A ?? 0) ? 1 : 0;
      const b = isHigh(inp.B ?? 0) ? 1 : 0;
      const cin = isHigh(inp.CIN ?? 0) ? 1 : 0;
      const sum = a + b + cin;
      return { S: sum & 1, COUT: sum >> 1 };
    }
    if (t === "ADD4") {
      const a = (Number(inp.A) || 0) & 0xf;
      const b = (Number(inp.B) || 0) & 0xf;
      const cin = isHigh(inp.CIN ?? 0) ? 1 : 0;
      const sum = a + b + cin;
      return { S: sum & 0xf, COUT: sum > 15 ? 1 : 0 };
    }
    if (t === "ADDSUB4") {
      const a = (Number(inp.A) || 0) & 0xf;
      const b = (Number(inp.B) || 0) & 0xf;
      const sub = isHigh(inp.SUB ?? 0) ? 1 : 0;
      const bEff = sub ? (~b & 0xf) : b;
      const sum = a + bEff + sub;
      return { S: sum & 0xf, COUT: sum > 15 ? 1 : 0 };
    }
    if (t === "ALU8") {
      const a = (Number(inp.A) || 0) & 0xff;
      const b = (Number(inp.B) || 0) & 0xff;
      const op = (Number(inp.OP) || 0) & 0x7;
      let y = 0;
      let c = 0;
      if (op === 0) {
        const s = a + b;
        y = s & 0xff;
        c = s > 255 ? 1 : 0;
      } else if (op === 1) {
        const s = a + (~b & 0xff) + 1;
        y = s & 0xff;
        c = s > 255 ? 1 : 0;
      } else if (op === 2) {
        y = a & b;
      } else if (op === 3) {
        y = a | b;
      } else {
        y = ~a & 0xff;
      }
      return { Y: y, Z: y === 0 ? 1 : 0, C: c, N: (y >> 7) & 1 };
    }
    if (t === "SR_LATCH") {
      const s = isHigh(inp.S ?? 0) ? 1 : 0;
      const r = isHigh(inp.R ?? 0) ? 1 : 0;
      const st = stateMap[node.id] || { q: 0 };
      if (s && !r) st.q = 1;
      else if (!s && r) st.q = 0;
      else if (s && r) return { Q: 0, QN: 0 };
      stateMap[node.id] = st;
      return { Q: st.q, QN: st.q ? 0 : 1 };
    }
    if (t === "D_LATCH") {
      const d = isHigh(inp.D ?? 0) ? 1 : 0;
      const en = isHigh(inp.EN ?? 0) ? 1 : 0;
      const st = stateMap[node.id] || { q: 0 };
      if (en) st.q = d;
      stateMap[node.id] = st;
      return { Q: st.q, QN: st.q ? 0 : 1 };
    }
    if (t === "D_FF") {
      const d = isHigh(inp.D ?? 0) ? 1 : 0;
      const clk = isHigh(inp.CLK ?? 0) ? 1 : 0;
      const st = stateMap[node.id] || { q: 0, prevClk: 0 };
      if (st.prevClk === 0 && clk === 1) st.q = d;
      st.prevClk = clk;
      stateMap[node.id] = st;
      return { Q: st.q, QN: st.q ? 0 : 1 };
    }
    if (t === "REG8") {
      const d = (Number(inp.D) || 0) & 0xff;
      const load = isHigh(inp.LOAD ?? 0) ? 1 : 0;
      const clk = isHigh(inp.CLK ?? 0) ? 1 : 0;
      const st = stateMap[node.id] || { q: 0, prevClk: 0 };
      if (st.prevClk === 0 && clk === 1 && load) st.q = d;
      st.prevClk = clk;
      stateMap[node.id] = st;
      return { Q: st.q };
    }
    if (t === "PC4") {
      const d = (Number(inp.D) || 0) & 0xf;
      const ce = isHigh(inp.CE ?? 0) ? 1 : 0;
      const load = isHigh(inp.LOAD ?? 0) ? 1 : 0;
      const clk = isHigh(inp.CLK ?? 0) ? 1 : 0;
      const st = stateMap[node.id] || { q: 0, prevClk: 0 };
      if (st.prevClk === 0 && clk === 1) {
        if (load) st.q = d;
        else if (ce) st.q = (st.q + 1) & 0xf;
      }
      st.prevClk = clk;
      stateMap[node.id] = st;
      return { Q: st.q };
    }
    if (t === "RAM16") {
      const addr = (Number(inp.ADDR) || 0) & 0xf;
      const data = (Number(inp.DATA) || 0) & 0xff;
      const we = isHigh(inp.WE ?? 0) ? 1 : 0;
      const oe = isHigh(inp.OE ?? 0) ? 1 : 0;
      const clk = isHigh(inp.CLK ?? 0) ? 1 : 0;
      const st = stateMap[node.id] || { mem: new Array(16).fill(0), prevClk: 0 };
      if (st.prevClk === 0 && clk === 1 && we) {
        st.mem[addr] = data;
      }
      st.prevClk = clk;
      stateMap[node.id] = st;
      return { OUT: oe ? st.mem[addr] : "Z" };
    }
    return {};
  }

  function simulateCircuit(circuit, inputValues, stateMap = {}) {
    const nodeMap = new Map();
    for (const n of circuit.nodes) nodeMap.set(n.id, n);

    const pinValues = new Map();
    const outValues = {};

    for (let iter = 0; iter < 16; iter++) {
      let changed = false;

      // Drive IN nodes
      for (const n of circuit.nodes) {
        if (n.type === "IN") {
          const val = inputValues[n.label] !== undefined ? inputValues[n.label] : (n.val ?? 0);
          const k = `${n.id}:OUT`;
          if (pinValues.get(k) !== val) {
            pinValues.set(k, val);
            changed = true;
          }
        }
      }

      // Resolve inputs for every node from wires
      const nodeInputs = new Map();
      for (const n of circuit.nodes) {
        const def = CHIP_DEFS[n.type];
        if (!def) continue;
        const inp = {};
        for (const pinName of def.inputs) {
          const drivers = [];
          for (const w of circuit.wires) {
            if (w.toNode === n.id && w.toPin === pinName) {
              const v = pinValues.get(`${w.fromNode}:${w.fromPin}`);
              if (v !== undefined) drivers.push(v);
            }
          }
          // Special handling for NMOS + PULLUP sharing a node
          inp[pinName] = drivers.length ? resolveDrivers(drivers) : "Z";
        }
        nodeInputs.set(n.id, inp);
      }

      // Evaluate all non-IN nodes
      for (const n of circuit.nodes) {
        if (n.type === "IN") continue;
        if (n.type === "OUT") {
          const v = nodeInputs.get(n.id)?.IN ?? "Z";
          outValues[n.label] = v;
          continue;
        }
        const res = evalNode(n, nodeInputs.get(n.id) || {}, stateMap);
        for (const [pName, pVal] of Object.entries(res)) {
          const k = `${n.id}:${pName}`;
          if (pinValues.get(k) !== pVal) {
            pinValues.set(k, pVal);
            changed = true;
          }
        }
      }

      if (!changed && iter >= 1) break;
    }

    // Also compute final OUT values if any wire directly connects multiple outputs to OUT
    for (const n of circuit.nodes) {
      if (n.type === "OUT") {
        const drivers = [];
        for (const w of circuit.wires) {
          if (w.toNode === n.id && w.toPin === "IN") {
            const v = pinValues.get(`${w.fromNode}:${w.fromPin}`);
            if (v !== undefined) drivers.push(v);
          }
        }
        outValues[n.label] = drivers.length ? resolveDrivers(drivers) : "Z";
      }
    }

    return { pinValues, outValues, stateMap };
  }

  // =========================================================================
  // Wiring Lesson Specifications (1.2 - 4.3)
  // =========================================================================
  const WIRING_LESSONS = {
    "1.2": {
      title: "Switch & Inverter Sandbox",
      desc: "Wire VCC through a Pull-Up resistor to output Y, and connect an NMOS switch (Gate = A, Source = GND) to pull Y low when A = 1.",
      unlocks: ["NOT"],
      palette: ["VCC", "GND", "PULLUP", "NMOS"],
      inputs: [{ id: "in_A", label: "A", x: 40, y: 150, val: 0 }],
      outputs: [{ id: "out_Y", label: "Y", x: 500, y: 120 }],
      hint: "Wire VCC → Pull-Up → Y, GND → NMOS(S), A → NMOS(G), and NMOS(D) → Y.",
      starter: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", x: 40, y: 165, val: 0 },
          { id: "vcc1", type: "VCC", label: "VCC", x: 140, y: 40 },
          { id: "pu1", type: "PULLUP", label: "Pull-Up", x: 270, y: 40 },
          { id: "gnd1", type: "GND", label: "GND", x: 140, y: 230 },
          { id: "nmos1", type: "NMOS", label: "NMOS", x: 280, y: 170 },
          { id: "out_Y", type: "OUT", label: "Y", x: 490, y: 110 },
        ],
        wires: [
          { fromNode: "vcc1", fromPin: "OUT", toNode: "pu1", toPin: "IN" },
          { fromNode: "gnd1", fromPin: "OUT", toNode: "nmos1", toPin: "S" },
        ],
      },
      reference: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", x: 40, y: 165, val: 0 },
          { id: "vcc1", type: "VCC", label: "VCC", x: 140, y: 40 },
          { id: "pu1", type: "PULLUP", label: "Pull-Up", x: 270, y: 40 },
          { id: "gnd1", type: "GND", label: "GND", x: 140, y: 230 },
          { id: "nmos1", type: "NMOS", label: "NMOS", x: 280, y: 170 },
          { id: "out_Y", type: "OUT", label: "Y", x: 490, y: 110 },
        ],
        wires: [
          { fromNode: "vcc1", fromPin: "OUT", toNode: "pu1", toPin: "IN" },
          { fromNode: "pu1", fromPin: "OUT", toNode: "out_Y", toPin: "IN" },
          { fromNode: "gnd1", fromPin: "OUT", toNode: "nmos1", toPin: "S" },
          { fromNode: "in_A", fromPin: "OUT", toNode: "nmos1", toPin: "G" },
          { fromNode: "nmos1", fromPin: "D", toNode: "out_Y", toPin: "IN" },
        ],
      },
      testVectors: [
        { name: "A = 0 → Y = 1", inputs: { A: 0 }, expect: { Y: 1 } },
        { name: "A = 1 → Y = 0", inputs: { A: 1 }, expect: { Y: 0 } },
      ],
    },

    "1.3": {
      title: "Universal Gate Lab (NAND → AND & OR)",
      desc: "Prove NAND universality by building both AND_OUT and OR_OUT using only NAND gates.",
      unlocks: ["NAND", "AND", "OR"],
      palette: ["NAND"],
      inputs: [
        { id: "in_A", label: "A", x: 35, y: 80, val: 0 },
        { id: "in_B", label: "B", x: 35, y: 200, val: 0 },
      ],
      outputs: [
        { id: "out_AND", label: "AND_OUT", x: 500, y: 80 },
        { id: "out_OR", label: "OR_OUT", x: 500, y: 200 },
      ],
      hint: "AND(A,B) = NAND(NAND(A,B), NAND(A,B)). OR(A,B) = NAND(NAND(A,A), NAND(B,B)).",
      starter: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", x: 35, y: 80, val: 0 },
          { id: "in_B", type: "IN", label: "B", x: 35, y: 200, val: 0 },
          { id: "n1", type: "NAND", label: "NAND", x: 185, y: 65 },
          { id: "n2", type: "NAND", label: "NAND", x: 335, y: 65 },
          { id: "out_AND", type: "OUT", label: "AND_OUT", x: 495, y: 75 },
          { id: "out_OR", type: "OUT", label: "OR_OUT", x: 495, y: 205 },
        ],
        wires: [],
      },
      reference: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", x: 35, y: 80, val: 0 },
          { id: "in_B", type: "IN", label: "B", x: 35, y: 200, val: 0 },
          { id: "n1", type: "NAND", label: "NAND", x: 185, y: 60 },
          { id: "n2", type: "NAND", label: "NAND", x: 335, y: 60 },
          { id: "n3", type: "NAND", label: "NAND", x: 185, y: 160 },
          { id: "n4", type: "NAND", label: "NAND", x: 185, y: 235 },
          { id: "n5", type: "NAND", label: "NAND", x: 335, y: 195 },
          { id: "out_AND", type: "OUT", label: "AND_OUT", x: 495, y: 70 },
          { id: "out_OR", type: "OUT", label: "OR_OUT", x: 495, y: 205 },
        ],
        wires: [
          { fromNode: "in_A", fromPin: "OUT", toNode: "n1", toPin: "A" },
          { fromNode: "in_B", fromPin: "OUT", toNode: "n1", toPin: "B" },
          { fromNode: "n1", fromPin: "Y", toNode: "n2", toPin: "A" },
          { fromNode: "n1", fromPin: "Y", toNode: "n2", toPin: "B" },
          { fromNode: "n2", fromPin: "Y", toNode: "out_AND", toPin: "IN" },
          { fromNode: "in_A", fromPin: "OUT", toNode: "n3", toPin: "A" },
          { fromNode: "in_A", fromPin: "OUT", toNode: "n3", toPin: "B" },
          { fromNode: "in_B", fromPin: "OUT", toNode: "n4", toPin: "A" },
          { fromNode: "in_B", fromPin: "OUT", toNode: "n4", toPin: "B" },
          { fromNode: "n3", fromPin: "Y", toNode: "n5", toPin: "A" },
          { fromNode: "n4", fromPin: "Y", toNode: "n5", toPin: "B" },
          { fromNode: "n5", fromPin: "Y", toNode: "out_OR", toPin: "IN" },
        ],
      },
      testVectors: [
        { name: "(0,0) → AND=0, OR=0", inputs: { A: 0, B: 0 }, expect: { AND_OUT: 0, OR_OUT: 0 } },
        { name: "(0,1) → AND=0, OR=1", inputs: { A: 0, B: 1 }, expect: { AND_OUT: 0, OR_OUT: 1 } },
        { name: "(1,0) → AND=0, OR=1", inputs: { A: 1, B: 0 }, expect: { AND_OUT: 0, OR_OUT: 1 } },
        { name: "(1,1) → AND=1, OR=1", inputs: { A: 1, B: 1 }, expect: { AND_OUT: 1, OR_OUT: 1 } },
      ],
    },

    "2.1": {
      title: "4-NAND XOR Challenge",
      desc: "Construct XOR(A, B) using at most 4 NAND gates (no XOR chip allowed).",
      unlocks: ["XOR"],
      palette: ["NAND"],
      maxGates: 4,
      inputs: [
        { id: "in_A", label: "A", x: 35, y: 80, val: 0 },
        { id: "in_B", label: "B", x: 35, y: 200, val: 0 },
      ],
      outputs: [{ id: "out_Y", label: "XOR_OUT", x: 500, y: 140 }],
      hint: "W = NAND(A,B), X = NAND(A,W), Y = NAND(B,W), Out = NAND(X,Y).",
      starter: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", x: 35, y: 80, val: 0 },
          { id: "in_B", type: "IN", label: "B", x: 35, y: 200, val: 0 },
          { id: "n1", type: "NAND", label: "NAND", x: 165, y: 140 },
          { id: "n2", type: "NAND", label: "NAND", x: 295, y: 75 },
          { id: "n3", type: "NAND", label: "NAND", x: 295, y: 205 },
          { id: "n4", type: "NAND", label: "NAND", x: 410, y: 140 },
          { id: "out_Y", type: "OUT", label: "XOR_OUT", x: 510, y: 140 },
        ],
        wires: [],
      },
      reference: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", x: 35, y: 80, val: 0 },
          { id: "in_B", type: "IN", label: "B", x: 35, y: 200, val: 0 },
          { id: "n1", type: "NAND", label: "NAND", x: 165, y: 140 },
          { id: "n2", type: "NAND", label: "NAND", x: 295, y: 75 },
          { id: "n3", type: "NAND", label: "NAND", x: 295, y: 205 },
          { id: "n4", type: "NAND", label: "NAND", x: 410, y: 140 },
          { id: "out_Y", type: "OUT", label: "XOR_OUT", x: 510, y: 140 },
        ],
        wires: [
          { fromNode: "in_A", fromPin: "OUT", toNode: "n1", toPin: "A" },
          { fromNode: "in_B", fromPin: "OUT", toNode: "n1", toPin: "B" },
          { fromNode: "in_A", fromPin: "OUT", toNode: "n2", toPin: "A" },
          { fromNode: "n1", fromPin: "Y", toNode: "n2", toPin: "B" },
          { fromNode: "n1", fromPin: "Y", toNode: "n3", toPin: "A" },
          { fromNode: "in_B", fromPin: "OUT", toNode: "n3", toPin: "B" },
          { fromNode: "n2", fromPin: "Y", toNode: "n4", toPin: "A" },
          { fromNode: "n3", fromPin: "Y", toNode: "n4", toPin: "B" },
          { fromNode: "n4", fromPin: "Y", toNode: "out_Y", toPin: "IN" },
        ],
      },
      testVectors: [
        { name: "(0,0) → 0", inputs: { A: 0, B: 0 }, expect: { XOR_OUT: 0 } },
        { name: "(0,1) → 1", inputs: { A: 0, B: 1 }, expect: { XOR_OUT: 1 } },
        { name: "(1,0) → 1", inputs: { A: 1, B: 0 }, expect: { XOR_OUT: 1 } },
        { name: "(1,1) → 0", inputs: { A: 1, B: 1 }, expect: { XOR_OUT: 0 } },
      ],
    },

    "2.2": {
      title: "Bus Router Lab (Decoder + Tri-State Bus)",
      desc: "Wire a 2-to-4 Decoder to enable one of 4 Tri-State Buffers onto a shared BUS output without bus contention.",
      unlocks: ["MUX2", "DEC24", "TRI_BUF"],
      palette: ["DEC24", "TRI_BUF", "MUX2"],
      inputs: [
        { id: "in_S1", label: "S1", x: 30, y: 40, val: 0 },
        { id: "in_S0", label: "S0", x: 30, y: 90, val: 0 },
        { id: "in_D0", label: "D0", x: 30, y: 150, val: 1 },
        { id: "in_D1", label: "D1", x: 30, y: 195, val: 0 },
        { id: "in_D2", label: "D2", x: 30, y: 240, val: 1 },
        { id: "in_D3", label: "D3", x: 30, y: 285, val: 0 },
      ],
      outputs: [{ id: "out_BUS", label: "BUS", x: 510, y: 195 }],
      hint: "Wire (S1,S0) to DEC24(A1,A0). Connect Y0..Y3 to EN of 4 TRI_BUFs carrying D0..D3, and tie all 4 TRI_BUF outputs to BUS.",
      starter: {
        nodes: [
          { id: "in_S1", type: "IN", label: "S1", x: 30, y: 35, val: 0 },
          { id: "in_S0", type: "IN", label: "S0", x: 30, y: 85, val: 0 },
          { id: "in_D0", type: "IN", label: "D0", x: 30, y: 145, val: 1 },
          { id: "in_D1", type: "IN", label: "D1", x: 30, y: 195, val: 0 },
          { id: "in_D2", type: "IN", label: "D2", x: 30, y: 245, val: 1 },
          { id: "in_D3", type: "IN", label: "D3", x: 30, y: 295, val: 0 },
          { id: "dec1", type: "DEC24", label: "2:4 DEC", x: 165, y: 45 },
          { id: "t0", type: "TRI_BUF", label: "TRI0", x: 330, y: 125 },
          { id: "t1", type: "TRI_BUF", label: "TRI1", x: 330, y: 180 },
          { id: "t2", type: "TRI_BUF", label: "TRI2", x: 330, y: 235 },
          { id: "t3", type: "TRI_BUF", label: "TRI3", x: 330, y: 290 },
          { id: "out_BUS", type: "OUT", label: "BUS", x: 505, y: 205 },
        ],
        wires: [],
      },
      reference: {
        nodes: [
          { id: "in_S1", type: "IN", label: "S1", x: 30, y: 35, val: 0 },
          { id: "in_S0", type: "IN", label: "S0", x: 30, y: 85, val: 0 },
          { id: "in_D0", type: "IN", label: "D0", x: 30, y: 145, val: 1 },
          { id: "in_D1", type: "IN", label: "D1", x: 30, y: 195, val: 0 },
          { id: "in_D2", type: "IN", label: "D2", x: 30, y: 245, val: 1 },
          { id: "in_D3", type: "IN", label: "D3", x: 30, y: 295, val: 0 },
          { id: "dec1", type: "DEC24", label: "2:4 DEC", x: 165, y: 45 },
          { id: "t0", type: "TRI_BUF", label: "TRI0", x: 330, y: 125 },
          { id: "t1", type: "TRI_BUF", label: "TRI1", x: 330, y: 180 },
          { id: "t2", type: "TRI_BUF", label: "TRI2", x: 330, y: 235 },
          { id: "t3", type: "TRI_BUF", label: "TRI3", x: 330, y: 290 },
          { id: "out_BUS", type: "OUT", label: "BUS", x: 505, y: 205 },
        ],
        wires: [
          { fromNode: "in_S1", fromPin: "OUT", toNode: "dec1", toPin: "A1" },
          { fromNode: "in_S0", fromPin: "OUT", toNode: "dec1", toPin: "A0" },
          { fromNode: "in_D0", fromPin: "OUT", toNode: "t0", toPin: "IN" },
          { fromNode: "dec1", fromPin: "Y0", toNode: "t0", toPin: "EN" },
          { fromNode: "in_D1", fromPin: "OUT", toNode: "t1", toPin: "IN" },
          { fromNode: "dec1", fromPin: "Y1", toNode: "t1", toPin: "EN" },
          { fromNode: "in_D2", fromPin: "OUT", toNode: "t2", toPin: "IN" },
          { fromNode: "dec1", fromPin: "Y2", toNode: "t2", toPin: "EN" },
          { fromNode: "in_D3", fromPin: "OUT", toNode: "t3", toPin: "IN" },
          { fromNode: "dec1", fromPin: "Y3", toNode: "t3", toPin: "EN" },
          { fromNode: "t0", fromPin: "OUT", toNode: "out_BUS", toPin: "IN" },
          { fromNode: "t1", fromPin: "OUT", toNode: "out_BUS", toPin: "IN" },
          { fromNode: "t2", fromPin: "OUT", toNode: "out_BUS", toPin: "IN" },
          { fromNode: "t3", fromPin: "OUT", toNode: "out_BUS", toPin: "IN" },
        ],
      },
      testVectors: [
        { name: "Sel 00 → D0 (1)", inputs: { S1: 0, S0: 0, D0: 1, D1: 0, D2: 1, D3: 0 }, expect: { BUS: 1 } },
        { name: "Sel 01 → D1 (0)", inputs: { S1: 0, S0: 1, D0: 1, D1: 0, D2: 1, D3: 0 }, expect: { BUS: 0 } },
        { name: "Sel 10 → D2 (1)", inputs: { S1: 1, S0: 0, D0: 0, D1: 0, D2: 1, D3: 0 }, expect: { BUS: 1 } },
        { name: "Sel 11 → D3 (1)", inputs: { S1: 1, S0: 1, D0: 0, D1: 0, D2: 0, D3: 1 }, expect: { BUS: 1 } },
      ],
    },

    "2.3": {
      title: "4-Bit Ripple-Carry Adder",
      desc: "Wire a 4-bit Adder (built from chained Full Adders) and verify carry-out overflow on 10 + 7.",
      unlocks: ["HALF_ADDER", "FULL_ADDER", "ADD4"],
      palette: ["ADD4", "HALF_ADDER", "FULL_ADDER"],
      inputs: [
        { id: "in_A", label: "A", width: 4, x: 35, y: 75, val: 10 },
        { id: "in_B", label: "B", width: 4, x: 35, y: 155, val: 7 },
        { id: "in_CIN", label: "CIN", width: 1, x: 35, y: 235, val: 0 },
      ],
      outputs: [
        { id: "out_S", label: "SUM", width: 4, x: 500, y: 100 },
        { id: "out_COUT", label: "COUT", width: 1, x: 500, y: 190 },
      ],
      hint: "Connect A, B, CIN to the 4b Adder (ADD4) and wire S → SUM, COUT → COUT.",
      starter: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", width: 4, x: 35, y: 75, val: 10 },
          { id: "in_B", type: "IN", label: "B", width: 4, x: 35, y: 155, val: 7 },
          { id: "in_CIN", type: "IN", label: "CIN", width: 1, x: 35, y: 235, val: 0 },
          { id: "add1", type: "ADD4", label: "4b Adder", x: 250, y: 120 },
          { id: "out_S", type: "OUT", label: "SUM", width: 4, x: 495, y: 100 },
          { id: "out_COUT", type: "OUT", label: "COUT", width: 1, x: 495, y: 195 },
        ],
        wires: [],
      },
      reference: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", width: 4, x: 35, y: 75, val: 10 },
          { id: "in_B", type: "IN", label: "B", width: 4, x: 35, y: 155, val: 7 },
          { id: "in_CIN", type: "IN", label: "CIN", width: 1, x: 35, y: 235, val: 0 },
          { id: "add1", type: "ADD4", label: "4b Adder", x: 250, y: 120 },
          { id: "out_S", type: "OUT", label: "SUM", width: 4, x: 495, y: 100 },
          { id: "out_COUT", type: "OUT", label: "COUT", width: 1, x: 495, y: 195 },
        ],
        wires: [
          { fromNode: "in_A", fromPin: "OUT", toNode: "add1", toPin: "A" },
          { fromNode: "in_B", fromPin: "OUT", toNode: "add1", toPin: "B" },
          { fromNode: "in_CIN", fromPin: "OUT", toNode: "add1", toPin: "CIN" },
          { fromNode: "add1", fromPin: "S", toNode: "out_S", toPin: "IN" },
          { fromNode: "add1", fromPin: "COUT", toNode: "out_COUT", toPin: "IN" },
        ],
      },
      testVectors: [
        { name: "3 + 4 = 7 (COUT=0)", inputs: { A: 3, B: 4, CIN: 0 }, expect: { SUM: 7, COUT: 0 } },
        { name: "10 + 7 = 1 (COUT=1)", inputs: { A: 10, B: 7, CIN: 0 }, expect: { SUM: 1, COUT: 1 } },
        { name: "15 + 15 + 1 = 15 (COUT=1)", inputs: { A: 15, B: 15, CIN: 1 }, expect: { SUM: 15, COUT: 1 } },
      ],
    },

    "3.1": {
      title: "4-Bit Adder/Subtractor (Two's Complement)",
      desc: "Wire the 4-bit Adder/Subtractor with SUB mode pin to verify 6 - 2 = 4 and 3 - 5 = -2 (1110 = 0xE).",
      unlocks: ["ADDSUB4"],
      palette: ["ADDSUB4"],
      inputs: [
        { id: "in_A", label: "A", width: 4, x: 35, y: 75, val: 3 },
        { id: "in_B", label: "B", width: 4, x: 35, y: 155, val: 5 },
        { id: "in_SUB", label: "SUB", width: 1, x: 35, y: 235, val: 1 },
      ],
      outputs: [
        { id: "out_S", label: "DIFF", width: 4, x: 500, y: 100 },
        { id: "out_COUT", label: "COUT", width: 1, x: 500, y: 190 },
      ],
      hint: "Wire A, B, and SUB to ADDSUB4, then connect S → DIFF and COUT → COUT.",
      starter: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", width: 4, x: 35, y: 75, val: 3 },
          { id: "in_B", type: "IN", label: "B", width: 4, x: 35, y: 155, val: 5 },
          { id: "in_SUB", type: "IN", label: "SUB", width: 1, x: 35, y: 235, val: 1 },
          { id: "as1", type: "ADDSUB4", label: "4b Add/Sub", x: 250, y: 120 },
          { id: "out_S", type: "OUT", label: "DIFF", width: 4, x: 495, y: 100 },
          { id: "out_COUT", type: "OUT", label: "COUT", width: 1, x: 495, y: 195 },
        ],
        wires: [],
      },
      reference: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", width: 4, x: 35, y: 75, val: 3 },
          { id: "in_B", type: "IN", label: "B", width: 4, x: 35, y: 155, val: 5 },
          { id: "in_SUB", type: "IN", label: "SUB", width: 1, x: 35, y: 235, val: 1 },
          { id: "as1", type: "ADDSUB4", label: "4b Add/Sub", x: 250, y: 120 },
          { id: "out_S", type: "OUT", label: "DIFF", width: 4, x: 495, y: 100 },
          { id: "out_COUT", type: "OUT", label: "COUT", width: 1, x: 495, y: 195 },
        ],
        wires: [
          { fromNode: "in_A", fromPin: "OUT", toNode: "as1", toPin: "A" },
          { fromNode: "in_B", fromPin: "OUT", toNode: "as1", toPin: "B" },
          { fromNode: "in_SUB", fromPin: "OUT", toNode: "as1", toPin: "SUB" },
          { fromNode: "as1", fromPin: "S", toNode: "out_S", toPin: "IN" },
          { fromNode: "as1", fromPin: "COUT", toNode: "out_COUT", toPin: "IN" },
        ],
      },
      testVectors: [
        { name: "6 + 2 = 8", inputs: { A: 6, B: 2, SUB: 0 }, expect: { DIFF: 8, COUT: 0 } },
        { name: "6 - 2 = 4", inputs: { A: 6, B: 2, SUB: 1 }, expect: { DIFF: 4, COUT: 1 } },
        { name: "3 - 5 = -2 (0xE / 1110)", inputs: { A: 3, B: 5, SUB: 1 }, expect: { DIFF: 14, COUT: 0 } },
      ],
    },

    "3.2": {
      title: "8-Bit Opcode ALU",
      desc: "Wire the 8-bit ALU (OP: 0=ADD, 1=SUB, 2=AND, 3=OR, 4=NOT) and inspect Zero (Z), Carry (C), and Negative (N) flags.",
      unlocks: ["ALU8"],
      palette: ["ALU8"],
      inputs: [
        { id: "in_A", label: "A", width: 8, x: 35, y: 75, val: 5 },
        { id: "in_B", label: "B", width: 8, x: 35, y: 155, val: 5 },
        { id: "in_OP", label: "OP", width: 3, x: 35, y: 235, val: 1 },
      ],
      outputs: [
        { id: "out_Y", label: "Y", width: 8, x: 500, y: 65 },
        { id: "out_Z", label: "Z", width: 1, x: 500, y: 135 },
        { id: "out_C", label: "C", width: 1, x: 500, y: 205 },
        { id: "out_N", label: "N", width: 1, x: 500, y: 270 },
      ],
      hint: "Connect A, B, OP to ALU8 and wire Y, Z, C, N to the four output probes.",
      starter: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", width: 8, x: 35, y: 75, val: 5 },
          { id: "in_B", type: "IN", label: "B", width: 8, x: 35, y: 155, val: 5 },
          { id: "in_OP", type: "IN", label: "OP", width: 3, x: 35, y: 235, val: 1 },
          { id: "alu1", type: "ALU8", label: "8b ALU", x: 250, y: 120 },
          { id: "out_Y", type: "OUT", label: "Y", width: 8, x: 500, y: 65 },
          { id: "out_Z", type: "OUT", label: "Z", width: 1, x: 500, y: 135 },
          { id: "out_C", type: "OUT", label: "C", width: 1, x: 500, y: 205 },
          { id: "out_N", type: "OUT", label: "N", width: 1, x: 500, y: 270 },
        ],
        wires: [],
      },
      reference: {
        nodes: [
          { id: "in_A", type: "IN", label: "A", width: 8, x: 35, y: 75, val: 5 },
          { id: "in_B", type: "IN", label: "B", width: 8, x: 35, y: 155, val: 5 },
          { id: "in_OP", type: "IN", label: "OP", width: 3, x: 35, y: 235, val: 1 },
          { id: "alu1", type: "ALU8", label: "8b ALU", x: 250, y: 120 },
          { id: "out_Y", type: "OUT", label: "Y", width: 8, x: 500, y: 65 },
          { id: "out_Z", type: "OUT", label: "Z", width: 1, x: 500, y: 135 },
          { id: "out_C", type: "OUT", label: "C", width: 1, x: 500, y: 205 },
          { id: "out_N", type: "OUT", label: "N", width: 1, x: 500, y: 270 },
        ],
        wires: [
          { fromNode: "in_A", fromPin: "OUT", toNode: "alu1", toPin: "A" },
          { fromNode: "in_B", fromPin: "OUT", toNode: "alu1", toPin: "B" },
          { fromNode: "in_OP", fromPin: "OUT", toNode: "alu1", toPin: "OP" },
          { fromNode: "alu1", fromPin: "Y", toNode: "out_Y", toPin: "IN" },
          { fromNode: "alu1", fromPin: "Z", toNode: "out_Z", toPin: "IN" },
          { fromNode: "alu1", fromPin: "C", toNode: "out_C", toPin: "IN" },
          { fromNode: "alu1", fromPin: "N", toNode: "out_N", toPin: "IN" },
        ],
      },
      testVectors: [
        { name: "5 - 5 = 0 (Z=1, C=1)", inputs: { A: 5, B: 5, OP: 1 }, expect: { Y: 0, Z: 1, C: 1, N: 0 } },
        { name: "3 - 5 = 0xFE (N=1)", inputs: { A: 3, B: 5, OP: 1 }, expect: { Y: 254, Z: 0, C: 0, N: 1 } },
        { name: "0xFF + 1 = 0 (Z=1, C=1)", inputs: { A: 255, B: 1, OP: 0 }, expect: { Y: 0, Z: 1, C: 1, N: 0 } },
        { name: "0x0F & 0x33 = 0x03", inputs: { A: 0x0f, B: 0x33, OP: 2 }, expect: { Y: 0x03, Z: 0, C: 0, N: 0 } },
      ],
    },

    "4.1": {
      title: "1-Bit Latch Lab (Gated D Latch)",
      desc: "Upgrade an SR Latch with AND + NOT gates into a gated D Latch, and verify it holds 1 after Enable drops.",
      unlocks: ["SR_LATCH", "D_LATCH"],
      palette: ["SR_LATCH", "AND", "NOT", "D_LATCH"],
      inputs: [
        { id: "in_D", label: "D", x: 35, y: 90, val: 1 },
        { id: "in_EN", label: "EN", x: 35, y: 200, val: 1 },
      ],
      outputs: [{ id: "out_Q", label: "Q", x: 500, y: 140 }],
      hint: "S = D AND EN, R = (NOT D) AND EN, then feed S and R into SR_LATCH.",
      starter: {
        nodes: [
          { id: "in_D", type: "IN", label: "D", x: 35, y: 90, val: 1 },
          { id: "in_EN", type: "IN", label: "EN", x: 35, y: 200, val: 1 },
          { id: "not1", type: "NOT", label: "NOT", x: 135, y: 215 },
          { id: "and1", type: "AND", label: "AND", x: 245, y: 85 },
          { id: "and2", type: "AND", label: "AND", x: 245, y: 205 },
          { id: "sr1", type: "SR_LATCH", label: "SR Latch", x: 375, y: 140 },
          { id: "out_Q", type: "OUT", label: "Q", x: 505, y: 140 },
        ],
        wires: [],
      },
      reference: {
        nodes: [
          { id: "in_D", type: "IN", label: "D", x: 35, y: 90, val: 1 },
          { id: "in_EN", type: "IN", label: "EN", x: 35, y: 200, val: 1 },
          { id: "not1", type: "NOT", label: "NOT", x: 135, y: 215 },
          { id: "and1", type: "AND", label: "AND", x: 245, y: 85 },
          { id: "and2", type: "AND", label: "AND", x: 245, y: 205 },
          { id: "sr1", type: "SR_LATCH", label: "SR Latch", x: 375, y: 140 },
          { id: "out_Q", type: "OUT", label: "Q", x: 505, y: 140 },
        ],
        wires: [
          { fromNode: "in_D", fromPin: "OUT", toNode: "and1", toPin: "A" },
          { fromNode: "in_EN", fromPin: "OUT", toNode: "and1", toPin: "B" },
          { fromNode: "in_D", fromPin: "OUT", toNode: "not1", toPin: "A" },
          { fromNode: "not1", fromPin: "Y", toNode: "and2", toPin: "A" },
          { fromNode: "in_EN", fromPin: "OUT", toNode: "and2", toPin: "B" },
          { fromNode: "and1", fromPin: "Y", toNode: "sr1", toPin: "S" },
          { fromNode: "and2", fromPin: "Y", toNode: "sr1", toPin: "R" },
          { fromNode: "sr1", fromPin: "Q", toNode: "out_Q", toPin: "IN" },
        ],
      },
      isSequential: true,
      testVectors: [
        { name: "D=1, EN=1 → Q=1", inputs: { D: 1, EN: 1 }, expect: { Q: 1 } },
        { name: "D=0, EN=0 → Hold Q=1", inputs: { D: 0, EN: 0 }, expect: { Q: 1 } },
        { name: "D=0, EN=1 → Q=0", inputs: { D: 0, EN: 1 }, expect: { Q: 0 } },
        { name: "D=1, EN=0 → Hold Q=0", inputs: { D: 1, EN: 0 }, expect: { Q: 0 } },
      ],
    },

    "4.2": {
      title: "8-Bit Synchronous Register",
      desc: "Wire an 8-bit Register (8 D Flip-Flops + LOAD MUX) and verify it only captures DATA_IN on a rising CLK edge when LOAD = 1.",
      unlocks: ["D_FF", "REG8"],
      palette: ["REG8", "D_FF"],
      isSequential: true,
      inputs: [
        { id: "in_D", label: "DATA_IN", width: 8, x: 35, y: 75, val: 0x42 },
        { id: "in_LOAD", label: "LOAD", width: 1, x: 35, y: 155, val: 1 },
        { id: "in_CLK", label: "CLK", width: 1, x: 35, y: 235, val: 0 },
      ],
      outputs: [{ id: "out_Q", label: "Q", width: 8, x: 500, y: 145 }],
      hint: "Connect DATA_IN → REG8(D), LOAD → REG8(LOAD), CLK → REG8(CLK), and REG8(Q) → Q.",
      starter: {
        nodes: [
          { id: "in_D", type: "IN", label: "DATA_IN", width: 8, x: 35, y: 75, val: 0x42 },
          { id: "in_LOAD", type: "IN", label: "LOAD", width: 1, x: 35, y: 155, val: 1 },
          { id: "in_CLK", type: "IN", label: "CLK", width: 1, x: 35, y: 235, val: 0 },
          { id: "reg1", type: "REG8", label: "8b Register", x: 250, y: 130 },
          { id: "out_Q", type: "OUT", label: "Q", width: 8, x: 500, y: 145 },
        ],
        wires: [],
      },
      reference: {
        nodes: [
          { id: "in_D", type: "IN", label: "DATA_IN", width: 8, x: 35, y: 75, val: 0x42 },
          { id: "in_LOAD", type: "IN", label: "LOAD", width: 1, x: 35, y: 155, val: 1 },
          { id: "in_CLK", type: "IN", label: "CLK", width: 1, x: 35, y: 235, val: 0 },
          { id: "reg1", type: "REG8", label: "8b Register", x: 250, y: 130 },
          { id: "out_Q", type: "OUT", label: "Q", width: 8, x: 500, y: 145 },
        ],
        wires: [
          { fromNode: "in_D", fromPin: "OUT", toNode: "reg1", toPin: "D" },
          { fromNode: "in_LOAD", fromPin: "OUT", toNode: "reg1", toPin: "LOAD" },
          { fromNode: "in_CLK", fromPin: "OUT", toNode: "reg1", toPin: "CLK" },
          { fromNode: "reg1", fromPin: "Q", toNode: "out_Q", toPin: "IN" },
        ],
      },
      testVectors: [
        { name: "CLK=0, LOAD=1, D=0x42 → Q=0x00", inputs: { DATA_IN: 0x42, LOAD: 1, CLK: 0 }, expect: { Q: 0x00 } },
        { name: "CLK↑, LOAD=1, D=0x42 → Q=0x42", inputs: { DATA_IN: 0x42, LOAD: 1, CLK: 1 }, expect: { Q: 0x42 } },
        { name: "CLK↓, LOAD=0, D=0x99 → Hold 0x42", inputs: { DATA_IN: 0x99, LOAD: 0, CLK: 0 }, expect: { Q: 0x42 } },
        { name: "CLK↑, LOAD=0, D=0x99 → Hold 0x42", inputs: { DATA_IN: 0x99, LOAD: 0, CLK: 1 }, expect: { Q: 0x42 } },
      ],
    },

    "4.3": {
      title: "16-Byte RAM + Program Counter",
      desc: "Wire the 4-bit Program Counter (PC4) to address the 16-Byte Static RAM (RAM16) so the CPU can fetch bytes sequentially.",
      unlocks: ["PC4", "RAM16"],
      palette: ["PC4", "RAM16"],
      isSequential: true,
      inputs: [
        { id: "in_DATA", label: "DATA_IN", width: 8, x: 30, y: 50, val: 0x1e },
        { id: "in_WE", label: "WE", width: 1, x: 30, y: 115, val: 1 },
        { id: "in_OE", label: "OE", width: 1, x: 30, y: 170, val: 1 },
        { id: "in_CE", label: "CE", width: 1, x: 30, y: 225, val: 0 },
        { id: "in_CLK", label: "CLK", width: 1, x: 30, y: 280, val: 0 },
      ],
      outputs: [
        { id: "out_PC", label: "PC", width: 4, x: 505, y: 75 },
        { id: "out_DATA", label: "RAM_OUT", width: 8, x: 505, y: 205 },
      ],
      hint: "Wire CE and CLK to PC4, wire PC4(Q) → RAM16(ADDR) and PC probe, and wire DATA_IN, WE, OE, CLK to RAM16.",
      starter: {
        nodes: [
          { id: "in_DATA", type: "IN", label: "DATA_IN", width: 8, x: 30, y: 45, val: 0x1e },
          { id: "in_WE", type: "IN", label: "WE", width: 1, x: 30, y: 105, val: 1 },
          { id: "in_OE", type: "IN", label: "OE", width: 1, x: 30, y: 165, val: 1 },
          { id: "in_CE", type: "IN", label: "CE", width: 1, x: 30, y: 225, val: 0 },
          { id: "in_CLK", type: "IN", label: "CLK", width: 1, x: 30, y: 285, val: 0 },
          { id: "pc1", type: "PC4", label: "4b PC", x: 185, y: 215 },
          { id: "ram1", type: "RAM16", label: "16B RAM", x: 345, y: 130 },
          { id: "out_PC", type: "OUT", label: "PC", width: 4, x: 505, y: 75 },
          { id: "out_DATA", type: "OUT", label: "RAM_OUT", width: 8, x: 505, y: 205 },
        ],
        wires: [],
      },
      reference: {
        nodes: [
          { id: "in_DATA", type: "IN", label: "DATA_IN", width: 8, x: 30, y: 45, val: 0x1e },
          { id: "in_WE", type: "IN", label: "WE", width: 1, x: 30, y: 105, val: 1 },
          { id: "in_OE", type: "IN", label: "OE", width: 1, x: 30, y: 165, val: 1 },
          { id: "in_CE", type: "IN", label: "CE", width: 1, x: 30, y: 225, val: 0 },
          { id: "in_CLK", type: "IN", label: "CLK", width: 1, x: 30, y: 285, val: 0 },
          { id: "pc1", type: "PC4", label: "4b PC", x: 185, y: 215 },
          { id: "ram1", type: "RAM16", label: "16B RAM", x: 345, y: 130 },
          { id: "out_PC", type: "OUT", label: "PC", width: 4, x: 505, y: 75 },
          { id: "out_DATA", type: "OUT", label: "RAM_OUT", width: 8, x: 505, y: 205 },
        ],
        wires: [
          { fromNode: "in_CE", fromPin: "OUT", toNode: "pc1", toPin: "CE" },
          { fromNode: "in_CLK", fromPin: "OUT", toNode: "pc1", toPin: "CLK" },
          { fromNode: "pc1", fromPin: "Q", toNode: "out_PC", toPin: "IN" },
          { fromNode: "pc1", fromPin: "Q", toNode: "ram1", toPin: "ADDR" },
          { fromNode: "in_DATA", fromPin: "OUT", toNode: "ram1", toPin: "DATA" },
          { fromNode: "in_WE", fromPin: "OUT", toNode: "ram1", toPin: "WE" },
          { fromNode: "in_OE", fromPin: "OUT", toNode: "ram1", toPin: "OE" },
          { fromNode: "in_CLK", fromPin: "OUT", toNode: "ram1", toPin: "CLK" },
          { fromNode: "ram1", fromPin: "OUT", toNode: "out_DATA", toPin: "IN" },
        ],
      },
      testVectors: [
        { name: "Write 0x1E @ PC=0 (CLK↑)", inputs: { DATA_IN: 0x1e, WE: 1, OE: 1, CE: 0, CLK: 1 }, expect: { PC: 0, RAM_OUT: 0x1e } },
        { name: "CLK↓, CE=1 (inc PC next)", inputs: { DATA_IN: 0x2f, WE: 0, OE: 1, CE: 1, CLK: 0 }, expect: { PC: 0, RAM_OUT: 0x1e } },
        { name: "CLK↑, WE=1 → PC=1, Write 0x2F", inputs: { DATA_IN: 0x2f, WE: 1, OE: 1, CE: 1, CLK: 1 }, expect: { PC: 1, RAM_OUT: 0x2f } },
      ],
    },
  };

  // =========================================================================
  // Shared 8-Bit CPU Assembler & Emulator (used by 5.2, 5.3, 6.1, 6.2)
  // =========================================================================
  const OPCODES = {
    NOP: 0x0,
    LDA: 0x1,
    ADD: 0x2,
    SUB: 0x3,
    STA: 0x4,
    LDI: 0x5,
    JMP: 0x6,
    JC: 0x7,
    JZ: 0x8,
    OUT: 0xe,
    HLT: 0xf,
  };

  function disassembleByte(b) {
    const op = (b >> 4) & 0xf;
    const arg = b & 0xf;
    const name = Object.keys(OPCODES).find((k) => OPCODES[k] === op) || "DB";
    if (["NOP", "OUT", "HLT"].includes(name)) return name;
    if (name === "DB") return `0x${b.toString(16).toUpperCase().padStart(2, "0")}`;
    return `${name} 0x${arg.toString(16).toUpperCase()}`;
  }

  function createCpuState(ramBytes = []) {
    const ram = new Array(256).fill(0);
    for (let i = 0; i < Math.min(256, ramBytes.length); i++) {
      ram[i] = ramBytes[i] & 0xff;
    }
    return {
      pc: 0,
      a: 0,
      b: 0,
      sp: 0xef,
      ir: 0,
      mar: 0,
      out: 0,
      z: 0,
      c: 0,
      n: 0,
      halted: false,
      cycles: 0,
      outputs: [],
      ram,
    };
  }

  function stepCpu16(cpu) {
    if (cpu.halted) return cpu;
    const byte = cpu.ram[cpu.pc & 0xf];
    cpu.ir = byte;
    const op = (byte >> 4) & 0xf;
    const arg = byte & 0xf;
    cpu.pc = (cpu.pc + 1) & 0xf;
    cpu.cycles++;

    if (op === OPCODES.NOP) {
      // no-op
    } else if (op === OPCODES.LDA) {
      cpu.mar = arg;
      cpu.a = cpu.ram[arg] & 0xff;
    } else if (op === OPCODES.ADD) {
      cpu.mar = arg;
      cpu.b = cpu.ram[arg] & 0xff;
      const sum = cpu.a + cpu.b;
      cpu.c = sum > 255 ? 1 : 0;
      cpu.a = sum & 0xff;
      cpu.z = cpu.a === 0 ? 1 : 0;
      cpu.n = (cpu.a >> 7) & 1;
    } else if (op === OPCODES.SUB) {
      cpu.mar = arg;
      cpu.b = cpu.ram[arg] & 0xff;
      const diff = cpu.a + (~cpu.b & 0xff) + 1;
      cpu.c = diff > 255 ? 1 : 0;
      cpu.a = diff & 0xff;
      cpu.z = cpu.a === 0 ? 1 : 0;
      cpu.n = (cpu.a >> 7) & 1;
    } else if (op === OPCODES.STA) {
      cpu.mar = arg;
      cpu.ram[arg] = cpu.a & 0xff;
    } else if (op === OPCODES.LDI) {
      cpu.a = arg & 0xf;
    } else if (op === OPCODES.JMP) {
      cpu.pc = arg;
    } else if (op === OPCODES.JC) {
      if (cpu.c) cpu.pc = arg;
    } else if (op === OPCODES.JZ) {
      if (cpu.z) cpu.pc = arg;
    } else if (op === OPCODES.OUT) {
      cpu.out = cpu.a;
      cpu.outputs.push(cpu.out);
    } else if (op === OPCODES.HLT) {
      cpu.halted = true;
    }
    return cpu;
  }

  // Extended assembler for 6.1 & 6.2 (supports labels, .byte/DB, PUSH, POP, CALL, RET, and 8-bit addresses)
  function assembleProgram(src) {
    const lines = src.split(/\r?\n/);
    const labels = {};
    const parsed = [];

    for (let raw of lines) {
      const noComment = raw.split(";")[0].trim();
      if (!noComment) continue;
      let rest = noComment;
      const lblMatch = rest.match(/^([A-Za-z_][A-Za-z0-9_]*):\s*(.*)$/);
      if (lblMatch) {
        labels[lblMatch[1]] = parsed.length;
        rest = lblMatch[2].trim();
      }
      if (!rest) continue;
      const parts = rest.split(/[\s,]+/);
      const mnem = parts[0].toUpperCase();
      const argStr = parts[1] || null;
      parsed.push({ mnem, argStr });
    }

    const resolveVal = (s) => {
      if (!s) return 0;
      if (Object.prototype.hasOwnProperty.call(labels, s)) return labels[s];
      if (/^0x[0-9a-f]+$/i.test(s)) return parseInt(s, 16);
      const n = parseInt(s, 10);
      return Number.isNaN(n) ? 0 : n;
    };

    const bytes = new Array(256).fill(0);
    parsed.forEach((ins, idx) => {
      const val = resolveVal(ins.argStr);
      if (ins.mnem === "DB" || ins.mnem === ".BYTE") {
        bytes[idx] = val & 0xff;
      } else if (ins.mnem === "PUSH") {
        bytes[idx] = 0x90;
      } else if (ins.mnem === "POP") {
        bytes[idx] = 0xa0;
      } else if (ins.mnem === "CALL") {
        bytes[idx] = 0xb0 | (val & 0xf);
      } else if (ins.mnem === "RET") {
        bytes[idx] = 0xc0;
      } else if (ins.mnem === "STA" && val >= 16) {
        // Extended MMIO STA: encode 0xD0 + (val - 0xF0) for 0xF0..0xF8
        bytes[idx] = val >= 0xf0 ? 0xd0 | ((val - 0xf0) & 0xf) : 0x40 | (val & 0xf);
      } else if (Object.prototype.hasOwnProperty.call(OPCODES, ins.mnem)) {
        bytes[idx] = (OPCODES[ins.mnem] << 4) | (val & 0xf);
      }
    });

    return { bytes, length: parsed.length, labels };
  }

  function stepCpuExtended(cpu) {
    if (cpu.halted) return cpu;
    const byte = cpu.ram[cpu.pc & 0xff];
    cpu.ir = byte;
    const op = (byte >> 4) & 0xf;
    const arg = byte & 0xf;
    cpu.pc = (cpu.pc + 1) & 0xff;
    cpu.cycles++;

    if (op === 0x9) {
      // PUSH A
      cpu.ram[cpu.sp & 0xff] = cpu.a & 0xff;
      cpu.sp = (cpu.sp - 1) & 0xff;
    } else if (op === 0xa) {
      // POP A
      cpu.sp = (cpu.sp + 1) & 0xff;
      cpu.a = cpu.ram[cpu.sp & 0xff] & 0xff;
    } else if (op === 0xb) {
      // CALL addr
      cpu.ram[cpu.sp & 0xff] = cpu.pc & 0xff;
      cpu.sp = (cpu.sp - 1) & 0xff;
      cpu.pc = arg;
    } else if (op === 0xc) {
      // RET
      cpu.sp = (cpu.sp + 1) & 0xff;
      cpu.pc = cpu.ram[cpu.sp & 0xff] & 0xff;
    } else if (op === 0xd) {
      // MMIO STA (0xF0..0xF8)
      const mmioAddr = 0xf0 + arg;
      cpu.mar = mmioAddr;
      cpu.ram[mmioAddr] = cpu.a & 0xff;
    } else {
      cpu.pc = (cpu.pc - 1) & 0xff;
      cpu.cycles--;
      stepCpu16(cpu);
    }
    return cpu;
  }

  // =========================================================================
  // Mode 1: Bit/Hex/ASCII Inspector (1.1) & IEEE 754 Float Lab (3.3)
  // =========================================================================
  function asciiDisplay(code) {
    const names = {
      0: "NUL", 9: "TAB", 10: "LF", 13: "CR", 27: "ESC", 32: "SP", 127: "DEL",
    };
    if (names[code]) return names[code];
    if (code >= 33 && code <= 126) return `'${String.fromCharCode(code)}'`;
    return "CTRL";
  }

  function mountLab11(root, onPass) {
    let bits = [0, 1, 0, 0, 0, 0, 0, 1]; // 0x41 = 'A'
    const challenges = [
      { id: "c1", label: "Set byte to Decimal 42 (0x2A)", target: 42 },
      { id: "c2", label: "Set byte to ASCII 'A' (65 / 0x41)", target: 65 },
      { id: "c3", label: "Set byte to Hex 0xFF (255)", target: 255 },
    ];
    const passed = { c1: false, c2: false, c3: false };

    function val() {
      return bits.reduce((acc, b, i) => acc | (b << (7 - i)), 0);
    }

    function render() {
      const v = val();
      const hex = `0x${v.toString(16).toUpperCase().padStart(2, "0")}`;
      const bin = bits.join("");
      const weights = [128, 64, 32, 16, 8, 4, 2, 1];

      root.innerHTML = `
        <div class="cpu-lab-inspector">
          <div class="cpu-bit-row">
            ${bits
              .map(
                (b, idx) => `
              <button type="button" class="cpu-bit-btn${b ? " is-on" : ""}" data-bit="${idx}">
                <span class="cpu-bit-weight">${weights[idx]}</span>
                <span class="cpu-bit-val">${b}</span>
              </button>`
              )
              .join("")}
          </div>
          <div class="course-lab-metrics">
            <div class="course-lab-metric"><span>Unsigned Decimal</span><strong>${v}</strong></div>
            <div class="course-lab-metric"><span>Hexadecimal</span><strong>${hex}</strong></div>
            <div class="course-lab-metric"><span>Binary</span><strong>${bin}</strong></div>
            <div class="course-lab-metric"><span>ASCII</span><strong>${esc(asciiDisplay(v))}</strong></div>
          </div>
          <div class="cpu-test-bench">
            <div class="cpu-test-head">
              <span>Target Conversion Challenges</span>
              <button type="button" class="course-lab-preset" id="cpu11-check">Check Current Byte</button>
            </div>
            <div class="cpu-test-list">
              ${challenges
                .map(
                  (ch) => `
                <div class="cpu-test-row${passed[ch.id] ? " is-pass" : ""}">
                  <span class="cpu-led${passed[ch.id] ? " is-on" : ""}"></span>
                  <span>${esc(ch.label)}</span>
                  <span class="cpu-test-status">${passed[ch.id] ? "PASS" : "Pending"}</span>
                </div>`
                )
                .join("")}
            </div>
          </div>
        </div>
      `;

      root.querySelectorAll("[data-bit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = parseInt(btn.getAttribute("data-bit"), 10);
          bits[idx] = bits[idx] ? 0 : 1;
          const cur = val();
          challenges.forEach((ch) => {
            if (cur === ch.target) passed[ch.id] = true;
          });
          if (Object.values(passed).every(Boolean)) unlockChips("1.1", [], onPass);
          render();
        });
      });

      const chk = root.querySelector("#cpu11-check");
      if (chk) {
        chk.addEventListener("click", () => {
          const cur = val();
          challenges.forEach((ch) => {
            if (cur === ch.target) passed[ch.id] = true;
          });
          if (Object.values(passed).every(Boolean)) unlockChips("1.1", [], onPass);
          render();
        });
      }
    }

    render();
  }

  function floatToBits(num) {
    const buf = new ArrayBuffer(4);
    new DataView(buf).setFloat32(0, num, false);
    const u32 = new DataView(buf).getUint32(0, false);
    const arr = [];
    for (let i = 31; i >= 0; i--) arr.push((u32 >>> i) & 1);
    return arr;
  }

  function bitsToFloat(bits) {
    let u32 = 0;
    for (let i = 0; i < 32; i++) u32 = (u32 << 1) | (bits[i] & 1);
    const buf = new ArrayBuffer(4);
    new DataView(buf).setUint32(0, u32 >>> 0, false);
    return { val: new DataView(buf).getFloat32(0, false), u32: u32 >>> 0 };
  }

  function mountLab33(root, onPass) {
    let bits = floatToBits(0.1);
    const checks = { sign: false, exp: false, sum: false };

    function render() {
      const { val, u32 } = bitsToFloat(bits);
      const sign = bits[0];
      const exp = (u32 >>> 23) & 0xff;
      const mant = u32 & 0x7fffff;
      const expUnbiased = exp - 127;
      const hex = `0x${u32.toString(16).toUpperCase().padStart(8, "0")}`;

      const f01 = bitsToFloat(floatToBits(0.1)).val;
      const f02 = bitsToFloat(floatToBits(0.2)).val;
      const f03 = bitsToFloat(floatToBits(0.3)).val;
      const fSum = 0.1 + 0.2;

      root.innerHTML = `
        <div class="cpu-lab-inspector">
          <div class="course-lab-presets">
            <button type="button" class="course-lab-preset" data-f="0.1">0.1</button>
            <button type="button" class="course-lab-preset" data-f="0.2">0.2</button>
            <button type="button" class="course-lab-preset" data-f="-1.5">-1.5</button>
            <button type="button" class="course-lab-preset" data-f="Infinity">+Infinity</button>
            <button type="button" class="course-lab-preset" data-f="NaN">NaN</button>
          </div>
          <div class="cpu-ieee-bits">
            ${bits
              .map((b, i) => {
                const cls = i === 0 ? "is-sign" : i <= 8 ? "is-exp" : "is-mant";
                return `<button type="button" class="cpu-ieee-bit ${cls}${b ? " is-on" : ""}" data-fbit="${i}" title="Bit ${31 - i}">${b}</button>`;
              })
              .join("")}
          </div>
          <div class="cpu-ieee-legend">
            <span class="cpu-tag-sign">Sign (1b): ${sign}</span>
            <span class="cpu-tag-exp">Exponent (8b): ${exp} (2^${exp === 255 ? "special" : expUnbiased})</span>
            <span class="cpu-tag-mant">Mantissa (23b): 0x${mant.toString(16).toUpperCase()}</span>
          </div>
          <div class="course-lab-metrics">
            <div class="course-lab-metric"><span>Decoded float32</span><strong>${Number.isNaN(val) ? "NaN" : String(val)}</strong></div>
            <div class="course-lab-metric"><span>Hex Representation</span><strong>${hex}</strong></div>
          </div>
          <div class="cpu-ieee-diff">
            <div><strong>Why 0.1 + 0.2 ≠ 0.3 (float64):</strong> <code>0.1 + 0.2 = ${fSum}</code></div>
            <div><code>float32(0.1) = ${f01}</code> · <code>float32(0.2) = ${f02}</code> · <code>float32(0.3) = ${f03}</code></div>
          </div>
          <div class="cpu-test-bench">
            <div class="cpu-test-head">
              <span>Explorer Verification</span>
              <button type="button" class="course-lab-preset" id="cpu33-verify">Verify 0.1 + 0.2 Precision</button>
            </div>
            <div class="cpu-test-list">
              <div class="cpu-test-row${checks.sign ? " is-pass" : ""}">
                <span class="cpu-led${checks.sign ? " is-on" : ""}"></span>
                <span>Toggle Sign bit to inspect a negative float (e.g. -1.5)</span>
                <span class="cpu-test-status">${checks.sign ? "PASS" : "Pending"}</span>
              </div>
              <div class="cpu-test-row${checks.exp ? " is-pass" : ""}">
                <span class="cpu-led${checks.exp ? " is-on" : ""}"></span>
                <span>Inspect special exponent E = 255 (+Infinity or NaN)</span>
                <span class="cpu-test-status">${checks.exp ? "PASS" : "Pending"}</span>
              </div>
              <div class="cpu-test-row${checks.sum ? " is-pass" : ""}">
                <span class="cpu-led${checks.sum ? " is-on" : ""}"></span>
                <span>Verify 0.1 + 0.2 rounding offset</span>
                <span class="cpu-test-status">${checks.sum ? "PASS" : "Pending"}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      root.querySelectorAll("[data-fbit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = parseInt(btn.getAttribute("data-fbit"), 10);
          bits[i] = bits[i] ? 0 : 1;
          const { val: nv, u32: nu } = bitsToFloat(bits);
          if (nv < 0) checks.sign = true;
          if (((nu >>> 23) & 0xff) === 255) checks.exp = true;
          if (checks.sign && checks.exp && checks.sum) unlockChips("3.3", [], onPass);
          render();
        });
      });

      root.querySelectorAll("[data-f]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const raw = btn.getAttribute("data-f");
          const num = raw === "Infinity" ? Infinity : raw === "NaN" ? NaN : parseFloat(raw);
          bits = floatToBits(num);
          if (num < 0) checks.sign = true;
          if (!Number.isFinite(num)) checks.exp = true;
          if (checks.sign && checks.exp && checks.sum) unlockChips("3.3", [], onPass);
          render();
        });
      });

      const ver = root.querySelector("#cpu33-verify");
      if (ver) {
        ver.addEventListener("click", () => {
          checks.sum = 0.1 + 0.2 !== 0.3;
          if (checks.sign && checks.exp && checks.sum) unlockChips("3.3", [], onPass);
          render();
        });
      }
    }

    render();
  }

  // =========================================================================
  // Mode 2A: Interactive Gate/Chip Wiring Canvas (1.2 - 4.3)
  // =========================================================================
  function cloneCircuit(c) {
    return JSON.parse(JSON.stringify(c));
  }

  function mountWiringLab(root, lessonId, spec, onPass) {
    const saved = labStore.savedCircuits[lessonId];
    let circuit = saved ? cloneCircuit(saved) : cloneCircuit(spec.starter);
    let selectedOut = null; // { nodeId, pin }
    let testResults = null;
    let showHint = false;
    let liveState = {};

    function saveCircuit() {
      labStore.savedCircuits[lessonId] = cloneCircuit(circuit);
      saveLabStore();
    }

    function getInputValues() {
      const vals = {};
      for (const n of circuit.nodes) {
        if (n.type === "IN") vals[n.label] = n.val ?? 0;
      }
      return vals;
    }

    function runAllTests() {
      const simState = {};
      const results = [];
      let allPass = true;

      // Optional gate-count check (Lesson 2.1 <= 4 NANDs)
      if (spec.maxGates) {
        const gateCount = circuit.nodes.filter((n) => n.type === "NAND").length;
        const hasXor = circuit.nodes.some((n) => n.type === "XOR");
        const countOk = gateCount <= spec.maxGates && !hasXor;
        if (!countOk) allPass = false;
        results.push({
          name: `Gate budget: ${gateCount}/${spec.maxGates} NANDs (no XOR chip)`,
          pass: countOk,
        });
      }

      for (const vec of spec.testVectors) {
        const sim = simulateCircuit(circuit, vec.inputs, simState);
        let pass = true;
        for (const [outName, expected] of Object.entries(vec.expect)) {
          if (sim.outValues[outName] !== expected) pass = false;
        }
        if (!pass) allPass = false;
        results.push({ name: vec.name, pass });
      }

      testResults = { allPass, results };
      if (allPass) {
        unlockChips(lessonId, spec.unlocks || [], onPass);
      }
      render();
    }

    function render() {
      const sim = simulateCircuit(circuit, getInputValues(), liveState);
      const W = 580;
      const H = 335;

      // Build palette list: lesson primitives + unlocked persistent chips
      const paletteSet = new Set(spec.palette || []);
      for (const uc of labStore.unlockedChips) paletteSet.add(uc);
      const paletteList = [...paletteSet].filter((id) => CHIP_DEFS[id]);

      const pinCoords = new Map();
      const nodeHtml = circuit.nodes
        .map((n) => {
          const def = CHIP_DEFS[n.type] || { label: n.type, inputs: [], outputs: [] };
          const w = n.type === "IN" || n.type === "OUT" ? 74 : 96;
          const maxPins = Math.max(def.inputs.length, def.outputs.length, 1);
          const h = Math.max(38, 22 + maxPins * 18);

          const inPinsHtml = def.inputs
            .map((p, idx) => {
              const py = 20 + idx * 18;
              pinCoords.set(`${n.id}:in:${p}`, { x: n.x, y: n.y + py });
              return `
                <button type="button" class="cpu-pin cpu-pin-in" data-pin-role="in" data-node="${esc(n.id)}" data-pin="${esc(p)}" style="top:${py - 6}px" title="Input ${esc(p)}">
                  <span class="cpu-pin-dot"></span>
                  <span class="cpu-pin-lbl">${esc(p)}</span>
                </button>`;
            })
            .join("");

          const outPinsHtml = def.outputs
            .map((p, idx) => {
              const py = 20 + idx * 18;
              pinCoords.set(`${n.id}:out:${p}`, { x: n.x + w, y: n.y + py });
              const pv = sim.pinValues.get(`${n.id}:${p}`);
              const isSelected = selectedOut && selectedOut.nodeId === n.id && selectedOut.pin === p;
              return `
                <button type="button" class="cpu-pin cpu-pin-out${isHigh(pv) ? " is-high" : ""}${pv === "X" ? " is-err" : ""}${isSelected ? " is-selected" : ""}" data-pin-role="out" data-node="${esc(n.id)}" data-pin="${esc(p)}" style="top:${py - 6}px" title="Output ${esc(p)} = ${fmtVal(pv, n.width || 1)}">
                  <span class="cpu-pin-lbl">${esc(p)}</span>
                  <span class="cpu-pin-dot"></span>
                </button>`;
            })
            .join("");

          let bodyVal = "";
          if (n.type === "IN") {
            const width = n.width || 1;
            bodyVal = `<button type="button" class="cpu-node-toggle${isHigh(n.val) || Number(n.val) > 0 ? " is-high" : ""}" data-toggle-in="${esc(n.id)}">${fmtVal(n.val ?? 0, width)}</button>`;
          } else if (n.type === "OUT") {
            const width = n.width || 1;
            const ov = sim.outValues[n.label] ?? "Z";
            bodyVal = `<span class="cpu-node-probe${isHigh(ov) || (typeof ov === "number" && ov > 0) ? " is-high" : ""}${ov === "X" ? " is-err" : ""}">${fmtVal(ov, width)}</span>`;
          }

          const canRemove = n.type !== "IN" && n.type !== "OUT";

          return `
            <div class="cpu-node cpu-node--${esc(def.category || "gate")}" data-drag-node="${esc(n.id)}" style="left:${n.x}px;top:${n.y}px;width:${w}px;height:${h}px">
              <div class="cpu-node-head">
                <span>${esc(n.label || def.label)}</span>
                ${canRemove ? `<button type="button" class="cpu-node-del" data-del-node="${esc(n.id)}" title="Delete">×</button>` : ""}
              </div>
              ${bodyVal}
              ${inPinsHtml}
              ${outPinsHtml}
            </div>`;
        })
        .join("");

      const wiresSvg = circuit.wires
        .map((w, idx) => {
          const p1 = pinCoords.get(`${w.fromNode}:out:${w.fromPin}`);
          const p2 = pinCoords.get(`${w.toNode}:in:${w.toPin}`);
          if (!p1 || !p2) return "";
          const val = sim.pinValues.get(`${w.fromNode}:${w.fromPin}`);
          const cls = val === "X" ? "is-err" : val === "Z" ? "is-z" : isHigh(val) || (typeof val === "number" && val > 0) ? "is-high" : "is-low";
          const mx = (p1.x + p2.x) / 2;
          const d = `M ${p1.x} ${p1.y} C ${mx} ${p1.y}, ${mx} ${p2.y}, ${p2.x} ${p2.y}`;
          return `<g data-del-wire="${idx}"><path d="${d}" class="cpu-wire-hit" /><path d="${d}" class="cpu-wire ${cls}" /></g>`;
        })
        .join("");

      root.innerHTML = `
        <div class="cpu-workbench">
          <aside class="cpu-palette">
            <div class="cpu-palette-title">Chip Library</div>
            <div class="cpu-palette-list">
              ${paletteList
                .map((cid) => {
                  const unlocked = labStore.unlockedChips.includes(cid);
                  return `<button type="button" class="cpu-palette-btn${unlocked ? " is-unlocked" : ""}" data-add-chip="${esc(cid)}">
                    <span>${esc(CHIP_DEFS[cid].label)}</span>
                    ${unlocked ? `<span class="cpu-chip-badge" title="Verified in your library">✓</span>` : ""}
                  </button>`;
                })
                .join("")}
            </div>
            <div class="cpu-palette-tip">Click output pin → input pin to wire. Click wire to remove.</div>
          </aside>

          <div class="cpu-canvas-col">
            <div class="cpu-toolbar">
              <button type="button" class="course-btn-primary course-btn-sm" id="cpu-run-tests">Run Tests</button>
              ${spec.isSequential ? `<button type="button" class="course-lab-preset" id="cpu-clk-pulse">Clock Pulse ↑</button>` : ""}
              <button type="button" class="course-lab-preset" id="cpu-toggle-hint">Hint</button>
              <button type="button" class="course-lab-preset" id="cpu-load-ref">Load Reference</button>
              <button type="button" class="course-lab-preset" id="cpu-reset-circuit">Reset</button>
            </div>
            ${showHint ? `<div class="cpu-hint-bar">${esc(spec.hint)}</div>` : ""}
            <div class="cpu-board-scroll">
              <div class="cpu-board-viewport" id="cpu-board-viewport">
                <div class="cpu-board" id="cpu-board" style="width:${W}px;height:${H}px">
                  <svg class="cpu-wires-svg" width="${W}" height="${H}">${wiresSvg}</svg>
                  ${nodeHtml}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="cpu-test-bench">
          <div class="cpu-test-head">
            <span>Auto-Graded Test Vectors</span>
            ${
              testResults
                ? `<span class="cpu-bench-summary ${testResults.allPass ? "is-pass" : "is-fail"}">${
                    testResults.allPass ? "ALL TESTS PASSED · Chip Unlocked!" : "Some tests failed"
                  }</span>`
                : `<span class="cpu-bench-summary">Click "Run Tests" to verify</span>`
            }
          </div>
          <div class="cpu-test-list">
            ${(testResults ? testResults.results : spec.testVectors.map((v) => ({ name: v.name, pass: null })))
              .map(
                (r) => `
              <div class="cpu-test-row${r.pass === true ? " is-pass" : r.pass === false ? " is-fail" : ""}">
                <span class="cpu-led${r.pass === true ? " is-on" : r.pass === false ? " is-err" : ""}"></span>
                <span>${esc(r.name)}</span>
                <span class="cpu-test-status">${r.pass === true ? "PASS" : r.pass === false ? "FAIL" : "—"}</span>
              </div>`
              )
              .join("")}
          </div>
        </div>
      `;

      // Wire events
      root.querySelectorAll("[data-add-chip]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const type = btn.getAttribute("data-add-chip");
          const id = `${type.toLowerCase()}_${Date.now().toString(36).slice(-4)}`;
          circuit.nodes.push({ id, type, label: CHIP_DEFS[type].label, x: 200 + Math.round(Math.random() * 60), y: 90 + Math.round(Math.random() * 80) });
          saveCircuit();
          render();
        });
      });

      root.querySelectorAll("[data-del-node]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const nid = btn.getAttribute("data-del-node");
          circuit.nodes = circuit.nodes.filter((n) => n.id !== nid);
          circuit.wires = circuit.wires.filter((w) => w.fromNode !== nid && w.toNode !== nid);
          saveCircuit();
          render();
        });
      });

      root.querySelectorAll("[data-del-wire]").forEach((el) => {
        el.addEventListener("click", () => {
          const idx = parseInt(el.getAttribute("data-del-wire"), 10);
          circuit.wires.splice(idx, 1);
          saveCircuit();
          render();
        });
      });

      root.querySelectorAll("[data-toggle-in]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const nid = btn.getAttribute("data-toggle-in");
          const node = circuit.nodes.find((n) => n.id === nid);
          if (!node) return;
          const width = node.width || 1;
          if (width === 1) {
            node.val = node.val ? 0 : 1;
          } else {
            const max = (1 << width) - 1;
            const next = prompt(`Enter value for ${node.label} (0..${max} or 0x..):`, String(node.val ?? 0));
            if (next !== null) {
              const parsed = /^0x/i.test(next.trim()) ? parseInt(next.trim(), 16) : parseInt(next.trim(), 10);
              if (!Number.isNaN(parsed)) node.val = Math.max(0, Math.min(max, parsed));
            }
          }
          saveCircuit();
          render();
        });
      });

      root.querySelectorAll("[data-pin-role='out']").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const nodeId = btn.getAttribute("data-node");
          const pin = btn.getAttribute("data-pin");
          selectedOut = selectedOut && selectedOut.nodeId === nodeId && selectedOut.pin === pin ? null : { nodeId, pin };
          render();
        });
      });

      root.querySelectorAll("[data-pin-role='in']").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!selectedOut) return;
          const toNode = btn.getAttribute("data-node");
          const toPin = btn.getAttribute("data-pin");
          if (selectedOut.nodeId === toNode) return;
          const exists = circuit.wires.some(
            (w) => w.fromNode === selectedOut.nodeId && w.fromPin === selectedOut.pin && w.toNode === toNode && w.toPin === toPin
          );
          if (!exists) {
            circuit.wires.push({ fromNode: selectedOut.nodeId, fromPin: selectedOut.pin, toNode, toPin });
            saveCircuit();
          }
          selectedOut = null;
          render();
        });
      });

      // Responsive scale-to-fit for mobile viewports
      let boardScale = 1;
      const viewportEl = root.querySelector("#cpu-board-viewport");
      const boardEl = root.querySelector("#cpu-board");
      const applyBoardScale = () => {
        if (!viewportEl || !boardEl) return;
        const availW = viewportEl.clientWidth || W;
        boardScale = Math.min(1, Math.max(0.45, availW / W));
        boardEl.style.transform = boardScale < 1 ? `scale(${boardScale})` : "";
        boardEl.style.transformOrigin = "top left";
        viewportEl.style.height = `${Math.round(H * boardScale)}px`;
      };
      applyBoardScale();

      // Dragging nodes (Pointer Events for mouse + touch)
      root.querySelectorAll("[data-drag-node]").forEach((el) => {
        el.addEventListener("pointerdown", (e) => {
          if (e.target.closest("button")) return;
          e.preventDefault();
          const nid = el.getAttribute("data-drag-node");
          const node = circuit.nodes.find((n) => n.id === nid);
          if (!node) return;
          const startX = e.clientX;
          const startY = e.clientY;
          const origX = node.x;
          const origY = node.y;

          const onMove = (ev) => {
            node.x = Math.max(4, Math.min(W - 90, origX + (ev.clientX - startX) / boardScale));
            node.y = Math.max(4, Math.min(H - 44, origY + (ev.clientY - startY) / boardScale));
            el.style.left = `${node.x}px`;
            el.style.top = `${node.y}px`;
          };
          const onUp = () => {
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onUp);
            saveCircuit();
            render();
          };
          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onUp);
          window.addEventListener("pointercancel", onUp);
        });
      });

      root.querySelector("#cpu-run-tests")?.addEventListener("click", runAllTests);
      root.querySelector("#cpu-toggle-hint")?.addEventListener("click", () => { showHint = !showHint; render(); });
      root.querySelector("#cpu-load-ref")?.addEventListener("click", () => {
        circuit = cloneCircuit(spec.reference);
        liveState = {};
        testResults = null;
        saveCircuit();
        render();
      });
      root.querySelector("#cpu-reset-circuit")?.addEventListener("click", () => {
        circuit = cloneCircuit(spec.starter);
        liveState = {};
        testResults = null;
        saveCircuit();
        render();
      });
      root.querySelector("#cpu-clk-pulse")?.addEventListener("click", () => {
        const clk = circuit.nodes.find((n) => n.label === "CLK");
        if (clk) {
          clk.val = 0;
          simulateCircuit(circuit, getInputValues(), liveState);
          clk.val = 1;
          simulateCircuit(circuit, getInputValues(), liveState);
          clk.val = 0;
          saveCircuit();
          render();
        }
      });
    }

    render();
  }

  // =========================================================================
  // Mode 2B: Module 5 CPU Bus, Machine Code Loader & Microcode ROM (5.1 - 5.3)
  // =========================================================================
  function mountLab51(root, onPass) {
    let state = {
      pc: 0, mar: 0, ir: 0, a: 0, b: 0x05, out: 0,
      ram: [0x13, 0x24, 0xe0, 0x07, 0x05, 0, 0, 0],
      pins: { CO: 0, MI: 0, RO: 0, AI: 0, AO: 0, BI: 0, EO: 0, OI: 0 },
      bus: "Z",
      contention: false,
    };
    const tasks = { movedRamToA: false, addedToA: false };

    function computeBus() {
      const drivers = [];
      if (state.pins.CO) drivers.push(state.pc);
      if (state.pins.RO) drivers.push(state.ram[state.mar & 0x7]);
      if (state.pins.AO) drivers.push(state.a);
      if (state.pins.EO) drivers.push((state.a + state.b) & 0xff);
      if (drivers.length === 0) return { bus: "Z", contention: false };
      if (drivers.length > 1) return { bus: "X", contention: true };
      return { bus: drivers[0], contention: false };
    }

    function clockTick() {
      const { bus, contention } = computeBus();
      state.bus = bus;
      state.contention = contention;
      if (contention || bus === "Z") return render();
      if (state.pins.MI) state.mar = bus & 0x7;
      if (state.pins.AI) state.a = bus & 0xff;
      if (state.pins.BI) state.b = bus & 0xff;
      if (state.pins.OI) state.out = bus & 0xff;
      if (state.a === 0x07 && state.mar === 0x03) tasks.movedRamToA = true;
      if (state.a === 0x0c) tasks.addedToA = true;
      if (tasks.movedRamToA && tasks.addedToA) unlockChips("5.1", [], onPass);
      render();
    }

    function render() {
      const { bus, contention } = computeBus();
      const pinList = ["CO", "MI", "RO", "AI", "AO", "BI", "EO", "OI"];

      root.innerHTML = `
        <div class="cpu-bus-lab">
          <div class="cpu-bus-bar${contention ? " is-err" : ""}">
            <span>8-BIT SHARED BUS:</span>
            <strong>${bus === "X" ? "CONTENTION (X)" : bus === "Z" ? "FLOATING (Z)" : fmtVal(bus, 8)}</strong>
          </div>
          <div class="cpu-reg-grid">
            <div class="course-lab-metric"><span>PC</span><strong>${fmtVal(state.pc, 4)}</strong></div>
            <div class="course-lab-metric"><span>MAR</span><strong>${fmtVal(state.mar, 4)}</strong></div>
            <div class="course-lab-metric"><span>RAM[MAR]</span><strong>${fmtVal(state.ram[state.mar & 0x7], 8)}</strong></div>
            <div class="course-lab-metric"><span>Reg A</span><strong>${fmtVal(state.a, 8)}</strong></div>
            <div class="course-lab-metric"><span>Reg B</span><strong>${fmtVal(state.b, 8)}</strong></div>
            <div class="course-lab-metric"><span>ALU (A+B)</span><strong>${fmtVal((state.a + state.b) & 0xff, 8)}</strong></div>
            <div class="course-lab-metric"><span>OUT</span><strong>${fmtVal(state.out, 8)}</strong></div>
          </div>
          <div class="cpu-pin-controls">
            ${pinList
              .map(
                (p) => `<button type="button" class="cpu-ctrl-btn${state.pins[p] ? " is-on" : ""}" data-cpin="${p}">${p}: ${state.pins[p]}</button>`
              )
              .join("")}
            <button type="button" class="course-btn-primary course-btn-sm" id="cpu51-tick">Clock Tick ↑</button>
            <button type="button" class="course-lab-preset" id="cpu51-mar3">Set MAR=3</button>
            <button type="button" class="course-lab-preset" id="cpu51-reset">Reset</button>
          </div>
          <div class="cpu-test-bench">
            <div class="cpu-test-head"><span>Bus Transfer Challenges (RAM[3] = 0x07, B = 0x05)</span></div>
            <div class="cpu-test-list">
              <div class="cpu-test-row${tasks.movedRamToA ? " is-pass" : ""}">
                <span class="cpu-led${tasks.movedRamToA ? " is-on" : ""}"></span>
                <span>1. Set MAR=3, enable RO + AI, and Clock Tick to load 0x07 into Reg A</span>
                <span class="cpu-test-status">${tasks.movedRamToA ? "PASS" : "Pending"}</span>
              </div>
              <div class="cpu-test-row${tasks.addedToA ? " is-pass" : ""}">
                <span class="cpu-led${tasks.addedToA ? " is-on" : ""}"></span>
                <span>2. Enable EO + AI (disable RO) and Clock Tick to store A+B (0x0C) into Reg A</span>
                <span class="cpu-test-status">${tasks.addedToA ? "PASS" : "Pending"}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      root.querySelectorAll("[data-cpin]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const p = btn.getAttribute("data-cpin");
          state.pins[p] = state.pins[p] ? 0 : 1;
          render();
        });
      });
      root.querySelector("#cpu51-tick")?.addEventListener("click", clockTick);
      root.querySelector("#cpu51-mar3")?.addEventListener("click", () => { state.mar = 3; render(); });
      root.querySelector("#cpu51-reset")?.addEventListener("click", () => {
        state = {
          pc: 0, mar: 0, ir: 0, a: 0, b: 0x05, out: 0,
          ram: [0x13, 0x24, 0xe0, 0x07, 0x05, 0, 0, 0],
          pins: { CO: 0, MI: 0, RO: 0, AI: 0, AO: 0, BI: 0, EO: 0, OI: 0 },
          bus: "Z", contention: false,
        };
        render();
      });
    }

    render();
  }

  function mountLab52(root, onPass) {
    // 5-instruction program: LDA 0xE, ADD 0xF, STA 0xD, OUT, HLT with RAM[0xE]=7, RAM[0xF]=5
    const starterRam = [0x1e, 0x2f, 0x4d, 0xe0, 0xf0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0x07, 0x05];
    let ram = [...starterRam];
    let cpu = createCpuState(ram);
    let testPass = false;

    function runProgram() {
      cpu = createCpuState(ram);
      for (let i = 0; i < 32 && !cpu.halted; i++) stepCpu16(cpu);
      if (cpu.halted && cpu.out === 12 && cpu.ram[0x0d] === 12) {
        testPass = true;
        unlockChips("5.2", [], onPass);
      }
      render();
    }

    function render() {
      root.innerHTML = `
        <div class="cpu-mc-lab">
          <div class="cpu-toolbar">
            <button type="button" class="course-btn-primary course-btn-sm" id="cpu52-run">Run & Verify</button>
            <button type="button" class="course-lab-preset" id="cpu52-step">Step</button>
            <button type="button" class="course-lab-preset" id="cpu52-reset">Reset</button>
          </div>
          <div class="cpu-reg-grid">
            <div class="course-lab-metric"><span>PC</span><strong>${fmtVal(cpu.pc, 4)}</strong></div>
            <div class="course-lab-metric"><span>IR</span><strong>${fmtVal(cpu.ir, 8)} (${esc(disassembleByte(cpu.ir))})</strong></div>
            <div class="course-lab-metric"><span>Reg A</span><strong>${fmtVal(cpu.a, 8)} (${cpu.a})</strong></div>
            <div class="course-lab-metric"><span>OUT</span><strong>${cpu.out}</strong></div>
            <div class="course-lab-metric"><span>Status</span><strong>${cpu.halted ? "HALTED" : "READY"}</strong></div>
          </div>
          <div class="cpu-ram-grid">
            ${ram
              .map(
                (b, idx) => `
              <div class="cpu-ram-cell${cpu.pc === idx && !cpu.halted ? " is-pc" : ""}">
                <span class="cpu-ram-addr">0x${idx.toString(16).toUpperCase()}</span>
                <input type="text" class="cpu-ram-input" data-ram-idx="${idx}" value="${b.toString(16).toUpperCase().padStart(2, "0")}" maxlength="2" />
                <span class="cpu-ram-asm">${esc(disassembleByte(b))}</span>
              </div>`
              )
              .join("")}
          </div>
          <div class="cpu-test-bench">
            <div class="cpu-test-list">
              <div class="cpu-test-row${testPass ? " is-pass" : ""}">
                <span class="cpu-led${testPass ? " is-on" : ""}"></span>
                <span>Program computes RAM[0xE] + RAM[0xF] = 12, stores to RAM[0xD], outputs 12, and halts</span>
                <span class="cpu-test-status">${testPass ? "PASS" : "Pending"}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      root.querySelectorAll("[data-ram-idx]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const idx = parseInt(inp.getAttribute("data-ram-idx"), 10);
          const v = parseInt(inp.value, 16);
          if (!Number.isNaN(v)) ram[idx] = v & 0xff;
          cpu = createCpuState(ram);
          render();
        });
      });
      root.querySelector("#cpu52-run")?.addEventListener("click", runProgram);
      root.querySelector("#cpu52-step")?.addEventListener("click", () => {
        stepCpu16(cpu);
        ram = cpu.ram.slice(0, 16);
        render();
      });
      root.querySelector("#cpu52-reset")?.addEventListener("click", () => {
        ram = [...starterRam];
        cpu = createCpuState(ram);
        render();
      });
    }

    render();
  }

  function mountLab53(root, onPass) {
    const lines = ["CO", "MI", "RO", "II", "CE", "IO", "AI", "BI", "EO", "OI"];
    const expected = {
      "FETCH_T0": ["CO", "MI"],
      "FETCH_T1": ["RO", "II", "CE"],
      "LDA_T2": ["IO", "MI"],
      "LDA_T3": ["RO", "AI"],
      "ADD_T2": ["IO", "MI"],
      "ADD_T3": ["RO", "BI"],
      "ADD_T4": ["EO", "AI"],
      "OUT_T2": ["AO", "OI"],
    };
    const steps = Object.keys(expected);
    const matrix = {};
    for (const s of steps) matrix[s] = new Set();
    // Pre-fill FETCH T0/T1 so learner focuses on Execute, or let them edit all
    matrix.FETCH_T0 = new Set(["CO", "MI"]);
    matrix.FETCH_T1 = new Set(["RO", "II", "CE"]);

    let results = null;

    function runMicrocodeTests() {
      let allPass = true;
      const list = steps.map((s) => {
        const exp = expected[s];
        const got = matrix[s];
        const pass = exp.length === got.size && exp.every((k) => got.has(k));
        if (!pass) allPass = false;
        return { name: `${s.replace("_", " ")} (${exp.join(" | ")})`, pass };
      });
      results = { allPass, list };
      if (allPass) unlockChips("5.3", [], onPass);
      render();
    }

    function render() {
      root.innerHTML = `
        <div class="cpu-ucode-lab">
          <div class="cpu-toolbar">
            <button type="button" class="course-btn-primary course-btn-sm" id="cpu53-run">Run Microcode Tests</button>
            <button type="button" class="course-lab-preset" id="cpu53-fill">Load Reference</button>
            <button type="button" class="course-lab-preset" id="cpu53-clear">Clear Execute Ticks</button>
          </div>
          <div class="cpu-ucode-scroll">
            <table class="cpu-ucode-table">
              <thead>
                <tr>
                  <th>Micro-Tick</th>
                  ${lines.map((l) => `<th>${l}</th>`).join("")}
                </tr>
              </thead>
              <tbody>
                ${steps
                  .map(
                    (s) => `
                  <tr>
                    <td class="cpu-ucode-step">${esc(s.replace("_", " · "))}</td>
                    ${lines
                      .map((l) => {
                        const on = matrix[s].has(l);
                        return `<td><button type="button" class="cpu-ucode-bit${on ? " is-on" : ""}" data-ustep="${s}" data-uline="${l}">${on ? "1" : "0"}</button></td>`;
                      })
                      .join("")}
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
          <div class="cpu-test-bench">
            <div class="cpu-test-list">
              ${(results ? results.list : steps.map((s) => ({ name: s.replace("_", " "), pass: null })))
                .map(
                  (r) => `
                <div class="cpu-test-row${r.pass === true ? " is-pass" : r.pass === false ? " is-fail" : ""}">
                  <span class="cpu-led${r.pass === true ? " is-on" : r.pass === false ? " is-err" : ""}"></span>
                  <span>${esc(r.name)}</span>
                  <span class="cpu-test-status">${r.pass === true ? "PASS" : r.pass === false ? "FAIL" : "—"}</span>
                </div>`
                )
                .join("")}
            </div>
          </div>
        </div>
      `;

      root.querySelectorAll("[data-ustep]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const s = btn.getAttribute("data-ustep");
          const l = btn.getAttribute("data-uline");
          if (matrix[s].has(l)) matrix[s].delete(l);
          else matrix[s].add(l);
          render();
        });
      });
      root.querySelector("#cpu53-run")?.addEventListener("click", runMicrocodeTests);
      root.querySelector("#cpu53-fill")?.addEventListener("click", () => {
        for (const s of steps) matrix[s] = new Set(expected[s]);
        runMicrocodeTests();
      });
      root.querySelector("#cpu53-clear")?.addEventListener("click", () => {
        for (const s of steps) {
          if (!s.startsWith("FETCH")) matrix[s].clear();
        }
        results = null;
        render();
      });
    }

    render();
  }

  // =========================================================================
  // Mode 3: Assembly IDE (6.1), Stack + MMIO (6.2), Pipeline & Cache (6.3)
  // =========================================================================
  const ASM_COUNTDOWN = `; Countdown from 4 to 1
LDI 4
loop:
OUT
SUB one
JZ done
JMP loop
done:
HLT
one:
DB 1`;

  const ASM_FIB = `; Fibonacci up to 13
LDA a
OUT
ADD b
STA c
LDA b
STA a
LDA c
STA b
SUB limit
JZ done
JMP 0
done:
HLT
a: DB 0
b: DB 1
c: DB 0
limit: DB 13`;

  function mountLab61(root, onPass) {
    let source = ASM_COUNTDOWN;
    let cpu = createCpuState(assembleProgram(source).bytes);
    let testPass = false;

    function assembleAndReset() {
      const { bytes } = assembleProgram(source);
      cpu = createCpuState(bytes);
      render();
    }

    function runToHalt() {
      assembleAndReset();
      for (let i = 0; i < 64 && !cpu.halted; i++) stepCpu16(cpu);
      if (cpu.halted && cpu.outputs.length >= 3) {
        testPass = true;
        unlockChips("6.1", ["CPU8"], onPass);
      }
      render();
    }

    function render() {
      root.innerHTML = `
        <div class="cpu-asm-lab">
          <div class="cpu-toolbar">
            <button type="button" class="course-btn-primary course-btn-sm" id="cpu61-run">Assemble & Run</button>
            <button type="button" class="course-lab-preset" id="cpu61-step">Step</button>
            <button type="button" class="course-lab-preset" id="cpu61-reset">Reset</button>
            <button type="button" class="course-lab-preset" id="cpu61-p1">Countdown</button>
            <button type="button" class="course-lab-preset" id="cpu61-p2">Fibonacci</button>
          </div>
          <div class="cpu-asm-grid">
            <textarea id="cpu61-src" class="cpu-asm-editor" spellcheck="false">${esc(source)}</textarea>
            <div class="cpu-asm-state">
              <div class="cpu-reg-grid">
                <div class="course-lab-metric"><span>PC</span><strong>${fmtVal(cpu.pc, 4)}</strong></div>
                <div class="course-lab-metric"><span>A</span><strong>${cpu.a} (${fmtVal(cpu.a, 8)})</strong></div>
                <div class="course-lab-metric"><span>Flags</span><strong>Z=${cpu.z} C=${cpu.c} N=${cpu.n}</strong></div>
                <div class="course-lab-metric"><span>Cycles</span><strong>${cpu.cycles}</strong></div>
              </div>
              <div class="course-lab-metric">
                <span>OUT Log</span>
                <strong>${cpu.outputs.length ? cpu.outputs.join(", ") : "—"}</strong>
              </div>
            </div>
          </div>
          <div class="cpu-test-bench">
            <div class="cpu-test-list">
              <div class="cpu-test-row${testPass ? " is-pass" : ""}">
                <span class="cpu-led${testPass ? " is-on" : ""}"></span>
                <span>Assembly loop executes conditional branch (JZ/JC) and outputs ≥ 3 values before HLT</span>
                <span class="cpu-test-status">${testPass ? "PASS" : "Pending"}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      const ta = root.querySelector("#cpu61-src");
      ta?.addEventListener("input", () => { source = ta.value; });
      root.querySelector("#cpu61-run")?.addEventListener("click", runToHalt);
      root.querySelector("#cpu61-step")?.addEventListener("click", () => { stepCpu16(cpu); render(); });
      root.querySelector("#cpu61-reset")?.addEventListener("click", assembleAndReset);
      root.querySelector("#cpu61-p1")?.addEventListener("click", () => { source = ASM_COUNTDOWN; assembleAndReset(); });
      root.querySelector("#cpu61-p2")?.addEventListener("click", () => { source = ASM_FIB; assembleAndReset(); });
    }

    render();
  }

  const ASM_MMIO = `; Subroutine + MMIO 7-Seg & 8x8 Matrix
LDI 7
CALL draw
HLT
draw:
PUSH
STA 0xF0
LDI 15
STA 0xF1
STA 0xF2
POP
RET`;

  function mountLab62(root, onPass) {
    let source = ASM_MMIO;
    let cpu = createCpuState(assembleProgram(source).bytes);
    let testPass = false;

    function runMmio() {
      const { bytes } = assembleProgram(source);
      cpu = createCpuState(bytes);
      for (let i = 0; i < 64 && !cpu.halted; i++) stepCpuExtended(cpu);
      const hasMmio = cpu.ram[0xf0] > 0 || cpu.ram.slice(0xf1, 0xf9).some((v) => v > 0);
      if (cpu.halted && cpu.sp === 0xef && hasMmio) {
        testPass = true;
        unlockChips("6.2", [], onPass);
      }
      render();
    }

    function render() {
      const segVal = cpu.ram[0xf0] & 0xf;
      const matrixRows = [];
      for (let r = 0; r < 8; r++) {
        const byte = cpu.ram[0xf1 + r] & 0xff;
        const cells = [];
        for (let c = 7; c >= 0; c--) {
          const on = (byte >> c) & 1;
          cells.push(`<span class="cpu-led-px${on ? " is-on" : ""}"></span>`);
        }
        matrixRows.push(`<div class="cpu-led-row">${cells.join("")}</div>`);
      }

      root.innerHTML = `
        <div class="cpu-asm-lab">
          <div class="cpu-toolbar">
            <button type="button" class="course-btn-primary course-btn-sm" id="cpu62-run">Run & Verify MMIO</button>
            <button type="button" class="course-lab-preset" id="cpu62-step">Step</button>
            <button type="button" class="course-lab-preset" id="cpu62-reset">Reset</button>
          </div>
          <div class="cpu-asm-grid">
            <textarea id="cpu62-src" class="cpu-asm-editor" spellcheck="false">${esc(source)}</textarea>
            <div class="cpu-mmio-panel">
              <div class="cpu-reg-grid">
                <div class="course-lab-metric"><span>PC</span><strong>${fmtVal(cpu.pc, 8)}</strong></div>
                <div class="course-lab-metric"><span>SP</span><strong>${fmtVal(cpu.sp, 8)}</strong></div>
                <div class="course-lab-metric"><span>7-Seg (0xF0)</span><strong>${segVal.toString(16).toUpperCase()}</strong></div>
              </div>
              <div class="cpu-mmio-devices">
                <div class="cpu-seven-seg">${segVal.toString(16).toUpperCase()}</div>
                <div class="cpu-led-matrix">${matrixRows.join("")}</div>
              </div>
            </div>
          </div>
          <div class="cpu-test-bench">
            <div class="cpu-test-list">
              <div class="cpu-test-row${testPass ? " is-pass" : ""}">
                <span class="cpu-led${testPass ? " is-on" : ""}"></span>
                <span>Subroutine CALL/RET restores SP=0xEF and writes non-zero data to MMIO (0xF0–0xF8)</span>
                <span class="cpu-test-status">${testPass ? "PASS" : "Pending"}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      const ta = root.querySelector("#cpu62-src");
      ta?.addEventListener("input", () => { source = ta.value; });
      root.querySelector("#cpu62-run")?.addEventListener("click", runMmio);
      root.querySelector("#cpu62-step")?.addEventListener("click", () => { stepCpuExtended(cpu); render(); });
      root.querySelector("#cpu62-reset")?.addEventListener("click", () => {
        cpu = createCpuState(assembleProgram(source).bytes);
        render();
      });
    }

    render();
  }

  function mountLab63(root, onPass) {
    let forwarding = false;
    let scanOrder = "row"; // "row" | "col"
    const checks = { hazard: false, cache: false };

    function computePipeline() {
      const instrs = [
        "ADD R1, R2, R3",
        "SUB R4, R1, R5  ; RAW on R1",
        "AND R6, R1, R7",
        "OR  R8, R4, R2",
        "LDA R9, [0x10]",
        "STA R8, [0x14]",
      ];
      // Without forwarding: SUB stalls 2 cycles after ADD's EX
      const starts = forwarding ? [0, 1, 2, 3, 4, 5] : [0, 3, 4, 5, 6, 7];
      const stages = ["IF", "ID", "EX", "MEM", "WB"];
      const totalCycles = starts[starts.length - 1] + 5;
      return { instrs, starts, stages, totalCycles };
    }

    function simulateCache(order) {
      // 4x4 matrix (16 bytes), 2-line direct-mapped cache, 4 bytes per line
      const addrs = [];
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 4; j++) {
          addrs.push(order === "row" ? i * 4 + j : j * 4 + i);
        }
      }
      const lines = [null, null];
      let hits = 0;
      const trace = addrs.map((addr) => {
        const tag = Math.floor(addr / 4);
        const lineIdx = tag % 2;
        const hit = lines[lineIdx] === tag;
        if (hit) hits++;
        else lines[lineIdx] = tag;
        return { addr, hit };
      });
      return { hits, misses: 16 - hits, rate: Math.round((hits / 16) * 100), trace };
    }

    function render() {
      const pipe = computePipeline();
      const cache = simulateCache(scanOrder);

      root.innerHTML = `
        <div class="cpu-pipe-lab">
          <div class="cpu-toolbar">
            <button type="button" class="course-lab-preset${forwarding ? " is-active" : ""}" id="cpu63-fwd">
              ${forwarding ? "EX→EX Forwarding: ON" : "EX→EX Forwarding: OFF (Stall)"}
            </button>
            <button type="button" class="course-lab-preset${scanOrder === "row" ? " is-active" : ""}" id="cpu63-row">Row-Major Scan</button>
            <button type="button" class="course-lab-preset${scanOrder === "col" ? " is-active" : ""}" id="cpu63-col">Column-Major Scan</button>
          </div>

          <div class="cpu-pipe-grid">
            ${pipe.instrs
              .map((ins, idx) => {
                const st = pipe.starts[idx];
                const cells = [];
                for (let c = 0; c < pipe.totalCycles; c++) {
                  const stageIdx = c - st;
                  const lbl = stageIdx >= 0 && stageIdx < 5 ? pipe.stages[stageIdx] : "";
                  cells.push(`<span class="cpu-pipe-cell${lbl ? ` is-${lbl.toLowerCase()}` : ""}">${lbl}</span>`);
                }
                return `<div class="cpu-pipe-row"><span class="cpu-pipe-ins">${esc(ins)}</span><div class="cpu-pipe-cells">${cells.join("")}</div></div>`;
              })
              .join("")}
          </div>
          <div class="course-lab-metrics">
            <div class="course-lab-metric"><span>Pipeline Cycles</span><strong>${pipe.totalCycles} (CPI ${(pipe.totalCycles / 6).toFixed(2)})</strong></div>
            <div class="course-lab-metric"><span>Cache (${scanOrder}-major)</span><strong>${cache.hits}/16 Hits (${cache.rate}%)</strong></div>
          </div>
          <div class="cpu-cache-trace">
            ${cache.trace.map((t) => `<span class="cpu-cache-cell${t.hit ? " is-hit" : " is-miss"}" title="Addr ${t.addr}">${t.hit ? "H" : "M"}</span>`).join("")}
          </div>

          <div class="cpu-test-bench">
            <div class="cpu-test-list">
              <div class="cpu-test-row${checks.hazard ? " is-pass" : ""}">
                <span class="cpu-led${checks.hazard ? " is-on" : ""}"></span>
                <span>Enable EX→EX Forwarding to eliminate RAW stall bubbles (10 cycles)</span>
                <span class="cpu-test-status">${checks.hazard ? "PASS" : "Pending"}</span>
              </div>
              <div class="cpu-test-row${checks.cache ? " is-pass" : ""}">
                <span class="cpu-led${checks.cache ? " is-on" : ""}"></span>
                <span>Compare Row-Major (75% hit) vs Column-Major (0% hit) cache locality</span>
                <span class="cpu-test-status">${checks.cache ? "PASS" : "Pending"}</span>
              </div>
            </div>
          </div>
        </div>
      `;

      root.querySelector("#cpu63-fwd")?.addEventListener("click", () => {
        forwarding = !forwarding;
        if (forwarding) checks.hazard = true;
        if (checks.hazard && checks.cache) unlockChips("6.3", [], onPass);
        render();
      });
      root.querySelector("#cpu63-row")?.addEventListener("click", () => {
        scanOrder = "row";
        checks.cache = true;
        if (checks.hazard && checks.cache) unlockChips("6.3", [], onPass);
        render();
      });
      root.querySelector("#cpu63-col")?.addEventListener("click", () => {
        scanOrder = "col";
        checks.cache = true;
        if (checks.hazard && checks.cache) unlockChips("6.3", [], onPass);
        render();
      });
    }

    render();
  }

  // =========================================================================
  // Public Registry & API
  // =========================================================================
  const META = {
    "1.1": { title: "Bit / Hex / ASCII Inspector", desc: "Toggle 8 bit switches to see decimal, hexadecimal, and ASCII update live." },
    "3.3": { title: "IEEE 754 Floating-Point Explorer", desc: "Toggle Sign, Exponent, and Mantissa bits and inspect 0.1 + 0.2 rounding." },
    "5.1": { title: "CPU Bus Datapath", desc: "Toggle active-high control lines on a shared 8-bit tri-state bus." },
    "5.2": { title: "Machine Code RAM Loader", desc: "Edit raw 8-bit hex bytes in 16-byte RAM and step the CPU." },
    "5.3": { title: "Microcode ROM Lab", desc: "Program T0–T4 control-line bitmasks for FETCH, LDA, ADD, and OUT." },
    "6.1": { title: "Assembly IDE + Live CPU", desc: "Write loops with JZ/JC/JMP, assemble to RAM, and step clock-by-clock." },
    "6.2": { title: "MMIO Display + Subroutine Lab", desc: "Trace SP (CALL/RET/PUSH/POP) and write to the 7-Segment & 8×8 LED Matrix." },
    "6.3": { title: "Pipeline & Cache Visualizer", desc: "Resolve a RAW hazard with forwarding and compare row-major vs column-major locality." },
  };

  function hasLab(lessonId) {
    return Boolean(WIRING_LESSONS[lessonId] || META[lessonId]);
  }

  function renderLabMarkup(lessonId) {
    const info = WIRING_LESSONS[lessonId] || META[lessonId];
    if (!info) return "";
    const isPassed = Boolean(labStore.passedLabs[lessonId]);
    return `
      <section class="course-lab-card cpu-lab-card" data-cpu-lab-lesson="${esc(lessonId)}">
        <div class="course-lab-head">
          <div class="cpu-lab-head-row">
            <div class="course-lab-kicker">Interactive Hardware Lab · Lesson ${esc(lessonId)}</div>
            <span class="cpu-lab-badge${isPassed ? " is-passed" : ""}">${isPassed ? "Verified ✓" : "In Progress"}</span>
          </div>
          <h4>${esc(info.title)}</h4>
          <p>${esc(info.desc)}</p>
        </div>
        <div class="cpu-lab-mount"></div>
      </section>
    `;
  }

  function mountLab(rootEl, lessonId, opts = {}) {
    if (!rootEl) return;
    const card = rootEl.querySelector(`.cpu-lab-card[data-cpu-lab-lesson="${lessonId}"]`);
    const mountEl = card ? card.querySelector(".cpu-lab-mount") : null;
    if (!mountEl) return;

    const onPass = (lid, unlocked) => {
      const badge = card.querySelector(".cpu-lab-badge");
      if (badge) {
        badge.classList.add("is-passed");
        badge.textContent = "Verified ✓";
      }
      if (typeof opts.onPass === "function") opts.onPass(lid, unlocked);
    };

    if (lessonId === "1.1") return mountLab11(mountEl, onPass);
    if (lessonId === "3.3") return mountLab33(mountEl, onPass);
    if (lessonId === "5.1") return mountLab51(mountEl, onPass);
    if (lessonId === "5.2") return mountLab52(mountEl, onPass);
    if (lessonId === "5.3") return mountLab53(mountEl, onPass);
    if (lessonId === "6.1") return mountLab61(mountEl, onPass);
    if (lessonId === "6.2") return mountLab62(mountEl, onPass);
    if (lessonId === "6.3") return mountLab63(mountEl, onPass);
    if (WIRING_LESSONS[lessonId]) return mountWiringLab(mountEl, lessonId, WIRING_LESSONS[lessonId], onPass);
  }

  if (typeof window !== "undefined") {
    window.SuntubeCpuLabs = {
      hasLab,
      renderLabMarkup,
      mountLab,
      getStore: () => labStore,
      CHIP_ORDER,
    };
  }
})();
