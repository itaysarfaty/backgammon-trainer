import { messageOf } from '../message-of';

/** A value that the UI can watch. */
export class Store<T> {
  private readonly listeners = new Set<() => void>();

  constructor(private value: T) {}

  readonly get = (): T => this.value;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  set(value: T): void {
    this.value = value;
    for (const listener of this.listeners) listener();
  }
}

export interface FailedState {
  readonly phase: 'failed';
  readonly message: string;
}

/** Runs a step of a session. If it fails, the session shows that instead. */
export async function runStep<T>(state: Store<T | FailedState>, step: () => Promise<void>): Promise<void> {
  try {
    await step();
  } catch (error) {
    state.set({ phase: 'failed', message: messageOf(error) });
  }
}
