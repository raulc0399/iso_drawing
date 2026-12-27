import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { sceneErrors } from './public/js/scene.js';
import { ClaudeTerminalError, ClaudeTerminal, buildMessage } from './server/claude-terminal.js';
import { SceneExistsError, SceneStore, isSceneName } from './server/scene-store.js';

const DEFAULT_PORT = 4173;
const MAX_BODY_BYTES = 1024 * 1024;
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];
const CONTENT_TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDirectory = path.join(root, 'public');

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;

    if (size > MAX_BODY_BYTES) {
      throw new RequestError(413, 'The request is too large.');
    }

    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, 'The request is not valid JSON.');
  }
}

// Other websites open in the same browser must not be able to reach Claude or the scenes.
function checkOrigin(request) {
  const { host = '', origin } = request.headers;
  const isLocal = LOCAL_HOSTS.includes(host.replace(/:\d+$/, ''));
  const isSameOrigin = !origin || origin === `http://${host}`;

  if (!isLocal || !isSameOrigin) {
    throw new RequestError(403, 'Open the app on localhost.');
  }
}

async function sendFile(response, urlPath) {
  const file = path.join(publicDirectory, urlPath === '/' ? 'index.html' : urlPath);
  const isInside = file.startsWith(publicDirectory + path.sep);
  const info = isInside ? await stat(file).catch(() => null) : null;

  if (!info?.isFile()) {
    throw new RequestError(404, 'Not found.');
  }

  response.writeHead(200, { 'Content-Type': CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
  createReadStream(file).pipe(response);
}

export function createServer({ store, claude }) {
  const listeners = new Set();
  const watcher = store.watch((name) => listeners.forEach((response) => response.write(`data: ${JSON.stringify({ name })}\n\n`)));

  async function handleScene(request, response, name) {
    if (!isSceneName(name)) {
      throw new RequestError(400, 'Use lowercase letters, numbers and dashes for the name.');
    }

    if (request.method === 'GET') {
      const scene = await store.read(name).catch((error) => {
        throw error.code === 'ENOENT' ? new RequestError(404, `There is no scene "${name}".`) : new RequestError(422, `${name}.json is not valid JSON.`);
      });

      return sendJson(response, 200, scene);
    }

    const scene = await readJson(request);
    const errors = sceneErrors(scene);

    if (errors.length) {
      throw new RequestError(422, errors.join('; '));
    }

    await store.write(name, scene, { isNew: request.method === 'POST' });

    return sendJson(response, 200, { name });
  }

  async function handlePrompt(request, response) {
    const { name, markedIds, request: text } = await readJson(request);
    const isValid = isSceneName(name) && Array.isArray(markedIds) && markedIds.every((id) => typeof id === 'string') && typeof text === 'string' && text.trim();

    if (!isValid) {
      throw new RequestError(400, 'Type what Claude should change.');
    }

    if (!(await claude.isRunning())) {
      throw new RequestError(503, 'Claude is not running.');
    }

    await claude.send(buildMessage({ name, markedIds, request: text }));

    return sendJson(response, 202, {});
  }

  async function handleStart(response) {
    await claude.start();

    return sendJson(response, 200, {});
  }

  function handleEvents(request, response) {
    response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store' });
    response.write('\n');
    listeners.add(response);
    request.on('close', () => listeners.delete(response));
  }

  async function route(request, response) {
    checkOrigin(request);

    const { pathname } = new URL(request.url, 'http://localhost');
    const sceneName = pathname.match(/^\/api\/scenes\/([^/]+)$/)?.[1];
    const endpoint = `${request.method} ${pathname}`;

    if (sceneName && ['GET', 'POST', 'PUT'].includes(request.method)) {
      return handleScene(request, response, sceneName);
    }

    switch (endpoint) {
      case 'GET /api/scenes':
        return sendJson(response, 200, await store.list());
      case 'GET /api/events':
        return handleEvents(request, response);
      case 'GET /api/claude':
        return sendJson(response, 200, { isRunning: await claude.isRunning() });
      case 'POST /api/claude/start':
        return handleStart(response);
      case 'POST /api/claude/prompts':
        return handlePrompt(request, response);
      default:
        if (request.method !== 'GET') {
          throw new RequestError(405, 'Not allowed.');
        }

        return sendFile(response, decodeURIComponent(pathname));
    }
  }

  const server = http.createServer((request, response) => {
    route(request, response).catch((error) => {
      if (error instanceof SceneExistsError) {
        return sendJson(response, 409, { error: 'A scene with this name already exists.' });
      }

      if (error instanceof ClaudeTerminalError) {
        return sendJson(response, 503, { error: error.message });
      }

      if (!(error instanceof RequestError)) {
        console.error(error);
      }

      return sendJson(response, error.status ?? 500, { error: error.status ? error.message : 'Something went wrong on the server.' });
    });
  });

  server.on('close', () => watcher.close());

  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT ?? DEFAULT_PORT);
  const store = new SceneStore(path.join(root, 'scenes'));

  createServer({ store, claude: new ClaudeTerminal() }).listen(port, () => {
    console.log(`Iso scenes: http://localhost:${port}`);
  });
}
