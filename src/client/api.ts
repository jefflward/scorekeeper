import type { Action, SessionState } from '../shared/model.js';

export function byId(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error(`Missing element #${id}`);
  }
  return element;
}

/** Subscribes to server state. EventSource reconnects on its own if the server restarts. */
export function subscribe(onState: (state: SessionState) => void): EventSource {
  const source = new EventSource('/api/events');
  source.onmessage = (event: MessageEvent<string>) => {
    onState(JSON.parse(event.data) as SessionState);
  };
  return source;
}

export async function send(action: Action): Promise<SessionState> {
  const response = await fetch('/api/action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(action),
  });
  if (!response.ok) {
    throw new Error(`Action failed (${response.status})`);
  }
  return (await response.json()) as SessionState;
}
