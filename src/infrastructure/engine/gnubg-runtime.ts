import '../../../engine/build/wasm_exec.js';
import type { EngineMethod } from './transport';

/** What Go's wasm_exec.js and the engine add to the global scope. */
interface GoGlobals {
  Go: new () => {
    importObject: WebAssembly.Imports;
    run(instance: WebAssembly.Instance): Promise<void>;
  };
  wasm_get_moves?: (input: string) => string;
  wasm_evaluate_after_play?: (input: string) => string;
}

const scope = globalThis as unknown as GoGlobals;
const POLL_MS = 5;

/**
 * Starts the engine in the current thread. Go's run() resolves only when the
 * engine exits, so readiness is the appearance of wasm_get_moves, which the
 * engine registers after loading its data.
 */
export class GnubgRuntime {
  private exit: string | undefined;

  private constructor() {
    delete scope.wasm_get_moves;
  }

  static async start(
    instantiate: (imports: WebAssembly.Imports) => Promise<WebAssembly.Instance>,
  ): Promise<GnubgRuntime> {
    const runtime = new GnubgRuntime();
    const go = new scope.Go();
    const instance = await instantiate(go.importObject);
    go.run(instance).then(
      () => (runtime.exit = 'The engine stopped'),
      (error: unknown) => (runtime.exit = `The engine failed: ${String(error)}`),
    );
    while (!scope.wasm_get_moves) {
      runtime.throwIfExited();
      await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }
    return runtime;
  }

  call(method: EngineMethod, input: string): string {
    this.throwIfExited();
    if (method === 'load') return '{}';
    const run = method === 'rank' ? scope.wasm_get_moves : scope.wasm_evaluate_after_play;
    const output: unknown = run?.(input);
    // After a Go panic the exported functions return undefined.
    if (typeof output !== 'string') throw new Error('The engine stopped unexpectedly');
    return output;
  }

  private throwIfExited(): void {
    if (this.exit !== undefined) throw new Error(this.exit);
  }
}
