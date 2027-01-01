import type { EngineRequest, EngineResponse } from './engine.worker';
import type { EngineMethod, EngineTransport } from './transport';

interface PendingRequest {
  readonly resolve: (output: string) => void;
  readonly reject: (error: Error) => void;
}

/** Runs the engine in a Web Worker. After a failure, the next request starts a new worker. */
export class WorkerTransport implements EngineTransport {
  private worker: Worker | undefined;
  private nextId = 0;
  private readonly pending = new Map<number, PendingRequest>();

  request(method: EngineMethod, input: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const request: EngineRequest = { id: this.nextId++, method, input };
      this.pending.set(request.id, { resolve, reject });
      this.worker ??= this.startWorker();
      this.worker.postMessage(request);
    });
  }

  private startWorker(): Worker {
    const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (event: MessageEvent<EngineResponse>) => {
      const response = event.data;
      if ('error' in response) {
        this.fail(response.error);
        return;
      }
      this.pending.get(response.id)?.resolve(response.output);
      this.pending.delete(response.id);
    });
    worker.addEventListener('error', () => {
      this.fail('The engine could not start');
    });
    return worker;
  }

  private fail(message: string): void {
    this.worker?.terminate();
    this.worker = undefined;
    for (const { reject } of this.pending.values()) reject(new Error(message));
    this.pending.clear();
  }
}
