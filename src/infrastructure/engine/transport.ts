export type EngineMethod = 'load' | 'rank' | 'evaluate';

/** Carries JSON text to the engine and back, wherever it runs. */
export interface EngineTransport {
  request(method: EngineMethod, input: string): Promise<string>;
}
