export type Result = 'W' | 'D' | 'L';

export interface SessionState {
  history: Result[];
  startedAt: number;
}

export type Action =
  | { type: 'add'; result: Result }
  | { type: 'undo' }
  | { type: 'reset' }
  | { type: 'import'; history: Result[]; startedAt: number };

export const MAX_HISTORY = 10000;

export function isResult(value: unknown): value is Result {
  return value === 'W' || value === 'D' || value === 'L';
}

export function isResultArray(value: unknown): value is Result[] {
  return Array.isArray(value) && value.length <= MAX_HISTORY && value.every(isResult);
}
