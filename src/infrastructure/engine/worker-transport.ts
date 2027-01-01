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

  /**
   * The worker waits for `canStart`. On the first visit this lets the service
   * worker save the engine first, so that it is downloaded only once.
   */
  constructor(private readonly canStart: Promise<unknown>) {}

  async request(method: EngineMethod, input: string): Promise<string> {
    await this.canStart;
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
