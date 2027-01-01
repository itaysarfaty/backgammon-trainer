import { z } from 'zod';
import { type TrainingData, trainingData } from './records';
import type { TrainingStorage } from './training-storage';

const HEADER = { format: 'backgammon-trainer', version: 1 } as const;

const backup = z.object({
  format: z.literal(HEADER.format),
  version: z.literal(HEADER.version),
  data: trainingData,
});

/** Turns all stored data into JSON and back. */
export class BackupService {
  constructor(private readonly storage: TrainingStorage) {}

  async export(): Promise<string> {
    return JSON.stringify({ ...HEADER, data: await this.storage.readAll() });
  }

  /** Checks a backup without storing it. Throws an error meant for the reader. */
  parse(json: string): TrainingData {
    let content: unknown;
    try {
      content = JSON.parse(json);
    } catch {
      throw new Error('This file is not valid JSON.');
    }
    const result = backup.safeParse(content);
    if (result.success) return result.data.data;
    const [issue] = result.error.issues;
    const place = issue?.path.join('.') ?? '';
    throw new Error(`This is not a usable backup (${place || 'file'}: ${issue?.message ?? 'unknown problem'}).`);
  }

  /** Replaces everything stored with the backup. */
  async restore(data: TrainingData): Promise<void> {
    await this.storage.replaceAll(data);
  }
}
