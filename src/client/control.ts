import { isResult } from '../shared/model.js';
import type { Action, Result, SessionState } from '../shared/model.js';
import { computeStats, formatElapsed } from '../shared/stats.js';
import { byId, send, subscribe } from './api.js';

const el = {
  wins: byId('wins'),
  draws: byId('draws'),
  losses: byId('losses'),
  streak: byId('streak'),
  meta: byId('meta'),
  status: byId('status'),
  file: byId('file') as HTMLInputElement,
};

let current: SessionState = { history: [], startedAt: Date.now() };

function setStatus(message: string): void {
  el.status.textContent = message;
}

function render(): void {
  const stats = computeStats(current.history);
  el.wins.textContent = String(stats.wins);
  el.draws.textContent = String(stats.draws);
  el.losses.textContent = String(stats.losses);
  el.streak.hidden = !stats.streak;
  el.streak.textContent = stats.streak ? stats.streak.label : '';
  const score = stats.scorePct === null ? '–' : `${stats.scorePct}%`;
  el.meta.textContent = `${stats.total} games • score ${score} • ${formatElapsed(current.startedAt)}`;
}

async function act(action: Action): Promise<void> {
  try {
    current = await send(action);
    render();
    setStatus('');
  } catch {
    setStatus('Could not reach the server. Is it running?');
  }
}

async function addResult(result: Result): Promise<void> {
  await act({ type: 'add', result });
}

async function undo(): Promise<void> {
  await act({ type: 'undo' });
}

async function resetSession(): Promise<void> {
  if (window.confirm('Reset the session? This clears all results.')) {
    await act({ type: 'reset' });
  }
}

function exportJson(): void {
  const stats = computeStats(current.history);
  const data = {
    wins: stats.wins,
    draws: stats.draws,
    losses: stats.losses,
    history: current.history,
    startedAt: current.startedAt,
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `chess-session-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function importJson(file: File): Promise<void> {
  try {
    const parsed = JSON.parse(await file.text()) as { history?: Result[]; startedAt?: number };
    await act({
      type: 'import',
      history: parsed.history ?? [],
      startedAt: parsed.startedAt ?? Date.now(),
    });
  } catch {
    setStatus('That file is not a valid session export.');
  }
}

document.querySelectorAll<HTMLButtonElement>('[data-result]').forEach((button) => {
  button.addEventListener('click', async () => {
    const result = button.dataset['result'];
    if (isResult(result)) {
      await addResult(result);
    }
  });
});
byId('undo').addEventListener('click', undo);
byId('reset').addEventListener('click', resetSession);
byId('export').addEventListener('click', exportJson);
byId('import').addEventListener('click', () => el.file.click());
el.file.addEventListener('change', async () => {
  const file = el.file.files?.[0];
  el.file.value = '';
  if (file) {
    await importJson(file);
  }
});

document.addEventListener('keydown', async (event) => {
  if (event.repeat) {
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    await undo();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const key = event.key.toUpperCase();
  if (isResult(key)) {
    await addResult(key);
  }
});

subscribe((next) => {
  current = next;
  render();
});
setInterval(render, 30000);
render();
