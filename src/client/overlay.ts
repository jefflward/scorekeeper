import type { Result, SessionState } from '../shared/model.js';
import { computeStats, formatElapsed, recentResults } from '../shared/stats.js';
import { byId, subscribe } from './api.js';

// Optional modules via query string, e.g. /overlay?streak=1&compact=1&strip=1&score=1&timer=1&record=1
const params = new URLSearchParams(location.search);
// compact=1 puts the streak at the right end of the counts line and implies streak=1.
const compact = params.get('compact') === '1';
const show = {
  streak: compact || params.get('streak') === '1',
  strip: params.get('strip') === '1',
  score: params.get('score') === '1',
  timer: params.get('timer') === '1',
  record: params.get('record') === '1',
};

const el = {
  counts: byId('counts'),
  wins: byId('wins'),
  draws: byId('draws'),
  losses: byId('losses'),
  streak: byId('streak'),
  strip: byId('strip'),
  extras: byId('extras'),
};

if (compact) {
  el.counts.append(el.streak);
  el.streak.classList.add('inline');
}

const STRIP_ICON: Record<Result, string> = {
  W: 'icon plus win-bg',
  D: 'icon equals draw-bg',
  L: 'icon minus loss-bg',
};

let current: SessionState = { history: [], startedAt: Date.now() };

function render(): void {
  const stats = computeStats(current.history);
  el.wins.textContent = String(stats.wins);
  el.draws.textContent = String(stats.draws);
  el.losses.textContent = String(stats.losses);

  el.streak.hidden = !show.streak || !stats.streak;
  if (show.streak && stats.streak) {
    el.streak.textContent = stats.streak.label;
  }

  el.strip.hidden = !show.strip || stats.total === 0;
  if (show.strip) {
    const icons = recentResults(current.history).map((result) => {
      const icon = document.createElement('span');
      icon.className = STRIP_ICON[result];
      icon.setAttribute('aria-hidden', 'true');
      return icon;
    });
    el.strip.replaceChildren(...icons);
  }

  const parts: string[] = [];
  if (show.record) {
    parts.push(`${stats.wins}-${stats.draws}-${stats.losses}`);
  }
  if (show.score && stats.scorePct !== null) {
    parts.push(`${stats.scorePct}%`);
  }
  if (show.timer) {
    parts.push(formatElapsed(current.startedAt));
  }
  el.extras.hidden = parts.length === 0;
  el.extras.textContent = parts.join('  •  ');
}

subscribe((next) => {
  current = next;
  render();
});

if (show.timer) {
  setInterval(render, 30000);
}
render();
