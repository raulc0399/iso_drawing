import { execFile } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);

const SESSION = 'iso';
const COMMAND = 'claude';
const COMMAND_ARGUMENTS = ['--permission-mode', 'acceptEdits'];
const SCENES_DIRECTORY = fileURLToPath(new URL('../scenes', import.meta.url));
const VIEW_COMMAND = 'npm run claude';
const COLUMNS = 160;
const ROWS = 45;

// Claude Code shows its permission mode below the input line as soon as it accepts input.
const READY_TEXT = 'accept edits';
const READY_TIMEOUT_MS = 20000;
const READY_INTERVAL_MS = 250;

// A selected answer such as "❯ 1. Yes", or the key hint below a question.
const QUESTION_PATTERN = /^[\s│]*❯\s*\d+\.\s|esc to cancel/imu;
const ENTER_DELAY_MS = 400;
const MAX_REQUEST_LENGTH = 2000;

export class ClaudeTerminalError extends Error {}

// Control characters could press keys in the terminal, so everything becomes one plain line.
function toPlainLine(text) {
  return text.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').replace(/ {2,}/g, ' ').trim();
}

// The scene comes first, so the request can never start with a terminal command such as "!" or "/".
export function buildMessage({ name, markedIds, request }) {
  const marked = markedIds.length ? toPlainLine(markedIds.join(', ')) : 'none';

  return `Scene file: ${name}.json. Marked objects: ${marked}. Request: ${toPlainLine(request).slice(0, MAX_REQUEST_LENGTH)}`;
}

// Runs Claude's side of the app: a tmux session named "iso", started by the app or with "npm run claude".
export class ClaudeTerminal {
  constructor(session = SESSION, command = COMMAND, { args = COMMAND_ARGUMENTS, readyTimeoutMs = READY_TIMEOUT_MS } = {}) {
    this.session = session;
    this.target = `=${session}:`;
    this.command = command;
    this.args = args;
    this.readyTimeoutMs = readyTimeoutMs;
    this.starting = null;
  }

  // Resolves when Claude is ready for input. Calls during a start share that start.
  start() {
    this.starting ??= this.startAndWait().finally(() => {
      this.starting = null;
    });

    return this.starting;
  }

  async startAndWait() {
    const isNew = await this.openSession();

    if (isNew) {
      return this.waitUntilReady();
    }

    if (!(await this.isRunning())) {
      throw new ClaudeTerminalError(`The tmux session "${this.session}" is open, but Claude does not run in it. Close that session and try again.`);
    }
  }

  // Returns whether the session is new.
  async openSession() {
    if (await this.hasSession()) {
      return false;
    }

    const size = ['-x', String(COLUMNS), '-y', String(ROWS)];

    try {
      // With separate arguments tmux runs Claude without a shell, so the session ends together with Claude.
      await run('tmux', ['new-session', '-d', '-s', this.session, ...size, '-c', SCENES_DIRECTORY, this.command, ...this.args]);

      return true;
    } catch (error) {
      // Another process can open the session between the check and the start.
      if (await this.hasSession()) {
        return false;
      }

      throw new ClaudeTerminalError(`tmux could not start Claude: ${error.stderr?.trim() || error.message}`);
    }
  }

  async hasSession() {
    return run('tmux', ['has-session', '-t', this.target]).then(() => true, () => false);
  }

  async waitUntilReady() {
    const deadline = Date.now() + this.readyTimeoutMs;

    while (Date.now() < deadline) {
      const screen = await this.readScreen();

      if (screen.includes(READY_TEXT)) {
        return;
      }

      await delay(READY_INTERVAL_MS);
    }

    throw new ClaudeTerminalError(`Claude is waiting for you in the terminal, maybe with a question. Open it with "${VIEW_COMMAND}".`);
  }

  async readScreen() {
    try {
      const { stdout } = await run('tmux', ['capture-pane', '-p', '-t', this.target]);

      return stdout;
    } catch {
      throw new ClaudeTerminalError(`Claude closed. Check that "${this.command}" works in a terminal.`);
    }
  }

  // tmux refuses to attach inside another session, there the terminal has to switch instead.
  viewArguments({ isInsideTmux }) {
    return isInsideTmux ? ['switch-client', '-t', this.target] : ['-u', 'attach-session', '-t', this.target];
  }

  async isRunning() {
    try {
      const { stdout } = await run('tmux', ['display-message', '-p', '-t', this.target, '#{pane_current_command}']);

      return stdout.trim() === this.command;
    } catch {
      return false;
    }
  }

  async send(message) {
    // Enter would confirm the selected answer.
    if (QUESTION_PATTERN.test(await this.readScreen())) {
      throw new ClaudeTerminalError(`Claude is asking a question in the terminal. Answer it first: "${VIEW_COMMAND}".`);
    }

    await run('tmux', ['send-keys', '-t', this.target, '-l', '--', message]);

    // Claude Code treats an Enter that arrives together with the text as part of a paste.
    await delay(ENTER_DELAY_MS);
    await run('tmux', ['send-keys', '-t', this.target, 'Enter']);
  }
}
