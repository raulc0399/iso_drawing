import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import { createScene } from '../public/js/generator.js';
import { createServer } from '../server.js';
import { ClaudeTerminalError, ClaudeTerminal, buildMessage } from '../server/claude-terminal.js';
import { SceneStore } from '../server/scene-store.js';

const directory = mkdtempSync(path.join(tmpdir(), 'iso-scenes-'));
const claude = {
  isOn: true,
  startError: null,
  messages: [],
  isRunning: async () => claude.isOn,
  send: async (message) => claude.messages.push(message),
  start: async () => {
    if (claude.startError) {
      throw claude.startError;
    }

    claude.isOn = true;
  },
};
const isTmuxAvailable = spawnSync('tmux', ['-V']).status === 0;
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

test('the app can start Claude', async () => {
  claude.isOn = false;
  assert.equal((await call('POST', '/api/claude/start', { headers: { Origin: 'https://example.com' } })).status, 403);
  assert.equal((await call('GET', '/api/claude')).json().isRunning, false);

  assert.equal((await call('POST', '/api/claude/start')).status, 200);
  assert.equal((await call('GET', '/api/claude')).json().isRunning, true);

  claude.startError = new ClaudeTerminalError('Claude is waiting for you.');
  const response = await call('POST', '/api/claude/start');
  claude.startError = null;

  assert.equal(response.status, 503);
  assert.equal(response.json().error, 'Claude is waiting for you.');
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

// Runs a harmless shell script in place of Claude, in a tmux session of its own.
async function withStandIn(name, script, options, check) {
  const session = `iso-test-${name}-${process.pid}`;

  try {
    await check(new ClaudeTerminal(session, 'sh', { args: ['-c', script], ...options }), session);
  } finally {
    spawnSync('tmux', ['kill-session', '-t', `=${session}`]);
  }
}

const panePids = (session) => execFileSync('tmux', ['list-panes', '-s', '-t', `=${session}:`, '-F', '#{pane_pid}'], { encoding: 'utf8' });

test('Claude starts once and is ready afterwards', { skip: !isTmuxAvailable }, async () => {
  await withStandIn('start', 'sleep 0.5; echo "accept edits on"; read line', {}, async (terminal, session) => {
    assert.equal(await terminal.isRunning(), false);

    await Promise.all([terminal.start(), terminal.start()]);
    const pids = panePids(session);
    const screen = execFileSync('tmux', ['capture-pane', '-p', '-t', `=${session}:`], { encoding: 'utf8' });

    assert.equal(await terminal.isRunning(), true);
    assert.match(screen, /accept edits on/);

    await terminal.start();
    assert.equal(panePids(session), pids);
  });
});

test('two processes can start Claude at the same time', { skip: !isTmuxAvailable }, async () => {
  await withStandIn('race', 'echo "accept edits on"; read line', {}, async (terminal, session) => {
    const other = new ClaudeTerminal(session, 'sh', { args: terminal.args });

    await Promise.all([terminal.openSession(), other.openSession()]);
    assert.equal(panePids(session).trim().split('\n').length, 1);
  });
});

test('a start that waits for the user says so and keeps the terminal open', { skip: !isTmuxAvailable }, async () => {
  await withStandIn('wait', 'echo "Do you trust this folder?"; read line', { readyTimeoutMs: 500 }, async (terminal) => {
    await assert.rejects(terminal.start(), (error) => error instanceof ClaudeTerminalError && /waiting.*npm run claude/.test(error.message));
    assert.equal(await terminal.isRunning(), true);
  });
});

test('a start that ends right away fails without waiting', { skip: !isTmuxAvailable }, async () => {
  await withStandIn('end', 'exit 1', {}, async (terminal) => {
    await assert.rejects(terminal.start(), (error) => error instanceof ClaudeTerminalError && /closed/.test(error.message));
  });
});

test('a prompt never answers a question that Claude is asking', { skip: !isTmuxAvailable }, async () => {
  const answer = path.join(directory, 'answer.txt');
  const script = `echo "Do you want to proceed?"; echo " ❯ 1. Yes"; echo "   2. No"; read line; echo "answered" > ${answer}; sleep 5`;

  await withStandIn('question', script, {}, async (terminal) => {
    await terminal.openSession();
    await delay(300);

    await assert.rejects(terminal.send('Request: add a tree'), (error) => error instanceof ClaudeTerminalError && /question.*npm run claude/.test(error.message));
    await delay(200);
    assert.equal(existsSync(answer), false);
  });
});

test('the terminal opens inside and outside tmux', () => {
  const terminal = new ClaudeTerminal('iso-view');

  assert.deepEqual(terminal.viewArguments({ isInsideTmux: true }), ['switch-client', '-t', '=iso-view:']);
  assert.deepEqual(terminal.viewArguments({ isInsideTmux: false }), ['-u', 'attach-session', '-t', '=iso-view:']);
});
