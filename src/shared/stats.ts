import type { Result } from './model.js';

export const EMOJI: Record<Result, string> = { W: '🟩', D: '⬜', L: '🟥' };
const STREAK_ICON: Record<Result, string> = { W: '🔥', D: '🤝', L: '💀' };

export interface Streak {
  type: Result;
  count: number;
  label: string;
}

export interface Stats {
  wins: number;
  draws: number;
  losses: number;
  total: number;
  streak: Streak | null;
  /** Percentage 0-100, or null when no games have been played. */
  scorePct: number | null;
}

/** All derived values come from `history`, which is the single source of truth. */
export function computeStats(history: readonly Result[]): Stats {
  const wins = history.filter((r) => r === 'W').length;
  const draws = history.filter((r) => r === 'D').length;
  const losses = history.filter((r) => r === 'L').length;
  const total = history.length;

  let streak: Streak | null = null;
  const last = history[total - 1];
  if (last !== undefined) {
    let count = 0;
    for (let i = total - 1; i >= 0 && history[i] === last; i--) {
      count++;
    }
    streak = { type: last, count, label: `${STREAK_ICON[last]} ${last}${count}` };
  }

  const scorePct = total > 0 ? Math.round(((wins + draws * 0.5) / total) * 100) : null;
  return { wins, draws, losses, total, streak, scorePct };
}

export function recentStrip(history: readonly Result[], size = 8): string {
  return history.slice(-size).map((r) => EMOJI[r]).join('');
}

export function formatElapsed(startedAt: number, now: number = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - startedAt) / 60000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}
