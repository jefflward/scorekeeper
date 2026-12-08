import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { MAX_HISTORY, isResult, isResultArray } from '../shared/model.js';
import type { Action, SessionState } from '../shared/model.js';

// Bind to loopback only: the control page and OBS both run on this machine.
const HOST = '127.0.0.1';
const PORT = Number(process.env['PORT']) || 4510;
const ROOT = path.resolve(import.meta.dirname, '../..');
const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'session.json');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST_DIR = path.join(ROOT, 'dist');
const MAX_BODY_BYTES = 1_000_000;

const HTML_ROUTES: Record<string, string> = {
  '/': 'control.html',
  '/control': 'control.html',
  '/overlay': 'overlay.html',
};

// Only compiled client/shared modules with simple names are served from dist.
const SCRIPT_ROUTE = /^\/(client|shared)\/[a-z-]+\.js$/;

function newState(): SessionState {
  return { history: [], startedAt: Date.now() };
}

function loadState(): SessionState {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (typeof parsed === 'object' && parsed !== null) {
      const { history, startedAt } = parsed as Record<string, unknown>;
      if (isResultArray(history)) {
        return {
          history,
          startedAt: typeof startedAt === 'number' && Number.isFinite(startedAt) ? startedAt : Date.now(),
        };
      }
    }
  } catch {
    // Missing or corrupt file: start fresh.
  }
  return newState();
}

function saveState(next: SessionState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

function parseAction(value: unknown): Action | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const body = value as Record<string, unknown>;
  switch (body['type']) {
    case 'add':
      return isResult(body['result']) ? { type: 'add', result: body['result'] } : null;
    case 'undo':
      return { type: 'undo' };
    case 'reset':
      return { type: 'reset' };
    case 'import': {
      const startedAt = body['startedAt'];
      if (!isResultArray(body['history'])) {
        return null;
      }
      return {
        type: 'import',
        history: body['history'],
        startedAt: typeof startedAt === 'number' && Number.isFinite(startedAt) ? startedAt : Date.now(),
      };
    }
    default:
      return null;
  }
}

let state = loadState();
const sseClients = new Set<http.ServerResponse>();

function applyAction(action: Action): boolean {
  switch (action.type) {
    case 'add':
      if (state.history.length >= MAX_HISTORY) {
        return false;
      }
      state.history.push(action.result);
      return true;
    case 'undo':
      state.history.pop();
      return true;
    case 'reset':
      state = newState();
      return true;
    case 'import':
      state = { history: action.history, startedAt: action.startedAt };
      return true;
  }
}

function broadcast(): void {
  const payload = `data: ${JSON.stringify(state)}\n\n`;
  for (const res of sseClients) {
    res.write(payload);
  }
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error('Body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function isSameOrigin(req: http.IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) {
    return true;
  }
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

async function handleAction(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  if (!isSameOrigin(req)) {
    sendJson(res, 403, { error: 'Forbidden' });
    return;
  }
  // Requiring JSON forces a CORS preflight for cross-site requests.
  if (!String(req.headers['content-type'] ?? '').startsWith('application/json')) {
    sendJson(res, 415, { error: 'Expected application/json' });
    return;
  }
  let action: Action | null;
  try {
    action = parseAction(JSON.parse(await readBody(req)));
  } catch {
    sendJson(res, 400, { error: 'Invalid request body' });
    return;
  }
  if (!action || !applyAction(action)) {
    sendJson(res, 400, { error: 'Invalid action' });
    return;
  }
  saveState(state);
  broadcast();
  sendJson(res, 200, state);
}

function handleEvents(req: http.IncomingMessage, res: http.ServerResponse): void {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    Connection: 'keep-alive',
  });
  res.write(`data: ${JSON.stringify(state)}\n\n`);
  sseClients.add(res);
  req.on('close', () => sseClients.delete(res));
}

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

async function serveFile(res: http.ServerResponse, fullPath: string): Promise<void> {
  try {
    const data = await fs.promises.readFile(fullPath);
    res.writeHead(200, {
      'Content-Type': CONTENT_TYPES[path.extname(fullPath)] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}

async function route(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const { pathname } = new URL(req.url ?? '/', `http://${req.headers.host ?? HOST}`);

  if (req.method === 'GET' && pathname === '/api/state') {
    sendJson(res, 200, state);
  } else if (req.method === 'GET' && pathname === '/api/events') {
    handleEvents(req, res);
  } else if (req.method === 'POST' && pathname === '/api/action') {
    await handleAction(req, res);
  } else if (req.method === 'GET' && Object.hasOwn(HTML_ROUTES, pathname)) {
    await serveFile(res, path.join(PUBLIC_DIR, HTML_ROUTES[pathname] as string));
  } else if (req.method === 'GET' && SCRIPT_ROUTE.test(pathname)) {
    await serveFile(res, path.join(DIST_DIR, pathname));
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
}

const server = http.createServer(async (req, res) => {
  try {
    await route(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Internal error' });
    }
  }
});

// Keep SSE connections alive through idle periods.
setInterval(() => {
  for (const res of sseClients) {
    res.write(': ping\n\n');
  }
}, 25000).unref();

server.listen(PORT, HOST, () => {
  console.log(`Control page: http://localhost:${PORT}/`);
  console.log(`OBS overlay:  http://localhost:${PORT}/overlay`);
});
