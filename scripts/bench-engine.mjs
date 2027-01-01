// Measures the committed engine in Node: size, load time and time per roll.
import { readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import '../engine/build/wasm_exec.js';

const wasm = await readFile(new URL('../engine/build/gnubg.wasm', import.meta.url));
console.log(`size: ${wasm.length} bytes, ${gzipSync(wasm).length} gzipped`);

const started = performance.now();
const go = new globalThis.Go();
const { instance } = await WebAssembly.instantiate(wasm, go.importObject);
void go.run(instance);
while (!globalThis.wasm_get_moves) await new Promise((resolve) => setTimeout(resolve, 1));
console.log(`load: ${Math.round(performance.now() - started)} ms`);
console.log(`memory: ${Math.round(instance.exports.mem.buffer.byteLength / 2 ** 20)} MiB`);

const POSITIONS = {
  opening: { x: { 6: 5, 8: 3, 13: 5, 24: 2 }, o: { 6: 5, 8: 3, 13: 5, 24: 2 } },
  middle: { x: { 4: 2, 6: 4, 8: 3, 13: 4, 20: 2 }, o: { 6: 5, 8: 3, 13: 4, 22: 1, 24: 2 } },
  race: { x: { 3: 2, 5: 3, 6: 5, 8: 3, 10: 2 }, o: { 4: 3, 5: 3, 6: 5, 7: 2, 9: 2 } },
};
for (const [name, board] of Object.entries(POSITIONS)) {
  const times = [];
  for (let high = 1; high <= 6; high++) {
    for (let low = 1; low <= high; low++) {
      const before = performance.now();
      globalThis.wasm_get_moves(JSON.stringify({ board, player: 'x', dice: [high, low] }));
      times.push(performance.now() - before);
    }
  }
  times.sort((a, b) => a - b);
  console.log(`${name}: median ${Math.round(times[10])} ms, slowest ${Math.round(times[20])} ms (21 rolls)`);
}
process.exit();
