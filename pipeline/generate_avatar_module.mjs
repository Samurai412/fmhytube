import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jsonPath = path.join(ROOT, 'data', 'channel_avatars.json');
const jsPath = path.join(ROOT, 'data', 'channel_avatars.js');

const json = fs.readFileSync(jsonPath, 'utf8');
const code = `const CHANNEL_AVATARS = ${json};
if (typeof window !== "undefined") {
  window.CHANNEL_AVATARS = CHANNEL_AVATARS;
}
`;

fs.writeFileSync(jsPath, code, 'utf8');
console.log('Successfully wrote dual-mode data/channel_avatars.js');
