import wasmUrl from '../../../engine/build/gnubg.wasm?url';
import { messageOf } from '../../message-of';
import { GnubgRuntime } from './gnubg-runtime';
import type { EngineMethod } from './transport';

export interface EngineRequest {
  readonly id: number;
  readonly method: EngineMethod;
  readonly input: string;
}

export type EngineResponse =
  | { readonly id: number; readonly output: string }
  | { readonly id: number; readonly error: string };

const runtime = GnubgRuntime.start(async (imports) => {
  const response = await fetch(wasmUrl);
  if (!response.ok) throw new Error(`The engine could not be downloaded (${response.status})`);
  const { instance } = await WebAssembly.instantiate(await response.arrayBuffer(), imports);
  return instance;
});

async function respond({ id, method, input }: EngineRequest): Promise<EngineResponse> {
  try {
    return { id, output: (await runtime).call(method, input) };
  } catch (error) {
    return { id, error: messageOf(error) };
  }
}

self.addEventListener('message', (event: MessageEvent<EngineRequest>) => {
  void respond(event.data).then((response) => {
    self.postMessage(response);
  });
});
