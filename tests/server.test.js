import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import { createScene } from '../public/js/generator.js';
import { createServer } from '../server.js';
import { ClaudeTerminal, buildMessage } from '../server/claude-terminal.js';
import { SceneStore } from '../server/scene-store.js';

const directory = mkdtempSync(path.join(tmpdir(), 'iso-scenes-'));
const claude = { isOn: true, messages: [], isRunning: async () => claude.isOn, send: async (message) => claude.messages.push(message) };
const scene = createScene({ theme: 'harbor', size: 'small', seed: 7 });
let server;
let port;

before(async () => {
  server = createServer({ store: new SceneStore(directory), claude });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

after(() => {
  server.closeAllConnections();
  server.close();
  rmSync(directory, { recursive: true });
});

function call(method, urlPath, { body, headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const request = http.request({ port, host: '127.0.0.1', method, path: urlPath, headers: { Host: `localhost:${port}`, ...headers } }, (response) => {
      let text = '';
      response.on('data', (chunk) => {
        text += chunk;
      });
      response.on('end', () => resolve({ status: response.statusCode, text, json: () => JSON.parse(text) }));
    });
    request.on('error', reject);
    request.end(body === undefined ? undefined : JSON.stringify(body));
  });
}

test('a scene can be saved, listed, opened and changed', async () => {
  assert.equal((await call('POST', '/api/scenes/my-harbor', { body: scene })).status, 200);
  assert.deepEqual((await call('GET', '/api/scenes/my-harbor')).json(), scene);
  assert.deepEqual((await call('GET', '/api/scenes')).json().map(({ name }) => name), ['my-harbor']);

  const night = { ...scene, time: 'night' };
  assert.equal((await call('PUT', '/api/scenes/my-harbor', { body: night })).status, 200);
  assert.equal((await call('GET', '/api/scenes/my-harbor')).json().time, 'night');
});

test('a new scene never replaces an existing one', async () => {
  const response = await call('POST', '/api/scenes/my-harbor', { body: scene });

  assert.equal(response.status, 409);
  assert.equal((await call('GET', '/api/scenes/my-harbor')).json().time, 'night');
});

test('bad names, bad scenes and paths outside the app are refused', async () => {
  assert.equal((await call('PUT', '/api/scenes/..%2Fserver', { body: scene })).status, 400);
  assert.equal((await call('PUT', '/api/scenes/broken', { body: { theme: 'harbor' } })).status, 422);
  assert.equal((await call('GET', '/api/scenes/unknown')).status, 404);
  assert.equal((await call('GET', '/..%2Fpackage.json')).status, 404);
  assert.equal((await call('GET', '/js/app.js')).status, 200);
});

test('other websites cannot use the server', async () => {
  const prompt = { name: 'my-harbor', markedIds: [], request: 'add a boat' };

  assert.equal((await call('POST', '/api/claude/prompts', { body: prompt, headers: { Origin: 'https://example.com' } })).status, 403);
  assert.equal((await call('GET', '/api/scenes', { headers: { Host: 'example.com' } })).status, 403);
  assert.deepEqual(claude.messages, []);
});

test('prompts reach Claude with the file and the marked objects', async () => {
  const prompt = { name: 'my-harbor', markedIds: ['boat-1', 'crane-1'], request: 'paint these red' };

  assert.equal((await call('POST', '/api/claude/prompts', { body: prompt })).status, 202);
  assert.deepEqual(claude.messages, ['Scene file: my-harbor.json. Marked objects: boat-1, crane-1. Request: paint these red']);

  claude.isOn = false;
  assert.equal((await call('POST', '/api/claude/prompts', { body: prompt })).status, 503);
  claude.isOn = true;
});

test('a message is always one plain line', () => {
  const message = buildMessage({ name: 'a', markedIds: ['x\u001b[A'], request: '!ls\nsecond\u0003 line' });

  assert.equal(message, 'Scene file: a.json. Marked objects: x [A. Request: !ls second line');
});

test('changed scene files are announced to the app', async () => {
  const names = [];
  const request = http.get({ port, host: '127.0.0.1', path: '/api/events', headers: { Host: `localhost:${port}` } }, (response) => {
    response.on('data', (chunk) => names.push(...[...String(chunk).matchAll(/"name":"([^"]+)"/g)].map((match) => match[1])));
  });

  await delay(200);
  writeFileSync(path.join(directory, 'from-claude.json'), JSON.stringify(scene));
  await delay(500);
  request.destroy();

  assert.ok(names.includes('from-claude'));
});

test('the terminal link types into the right tmux session', async (t) => {
  const session = `iso-test-${process.pid}`;
  const output = path.join(directory, 'typed.txt');

  try {
    execFileSync('tmux', ['new-session', '-d', '-s', session, `exec cat > ${output}`]);
  } catch {
    t.skip('tmux is not available');

    return;
  }

  try {
    const terminal = new ClaudeTerminal(session, 'cat');
    await delay(300);

    const isRunning = await terminal.isRunning();
    await terminal.send("Request: it's a $HOME; \"test\"");
    await delay(200);

    assert.equal(isRunning, true);
    assert.equal(readFileSync(output, 'utf8'), "Request: it's a $HOME; \"test\"\n");
    assert.equal(await new ClaudeTerminal('iso-does-not-exist').isRunning(), false);
  } finally {
    execFileSync('tmux', ['kill-session', '-t', `=${session}`]);
  }
});
