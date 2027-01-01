import { readFile } from 'node:fs/promises';
import { GnubgEngine } from '../../src/infrastructure/engine/gnubg-engine';
import { GnubgRuntime } from '../../src/infrastructure/engine/gnubg-runtime';

/** The real engine, running in the test process instead of a worker. */
export async function startLocalEngine(): Promise<{ engine: GnubgEngine; runtime: GnubgRuntime }> {
  const wasm = await readFile(new URL('../../engine/build/gnubg.wasm', import.meta.url));
  const runtime = await GnubgRuntime.start(async (imports) => {
    const { instance } = await WebAssembly.instantiate(wasm, imports);
    return instance;
  });
  const engine = new GnubgEngine({
    request: (method, input) => Promise.resolve(runtime.call(method, input)),
  });
  return { engine, runtime };
}
