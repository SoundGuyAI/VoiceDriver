import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const fromRoot = name => fileURLToPath(new URL(name, import.meta.url));
export default defineConfig({build:{rolldownOptions:{input:{player:fromRoot('index.html'),map:fromRoot('dialogue-map.html'),dungeonMap:fromRoot('dungeon-map.html')}}}});
