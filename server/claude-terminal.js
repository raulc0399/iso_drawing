import { execFile } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';

const run = promisify(execFile);

const SESSION = 'iso';
const COMMAND = 'claude';
const ENTER_DELAY_MS = 400;
const MAX_REQUEST_LENGTH = 2000;

// Control characters could press keys in the terminal, so everything becomes one plain line.
function toPlainLine(text) {
  return text.replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').replace(/ {2,}/g, ' ').trim();
}

// The scene comes first, so the request can never start with a terminal command such as "!" or "/".
export function buildMessage({ name, markedIds, request }) {
  const marked = markedIds.length ? toPlainLine(markedIds.join(', ')) : 'none';

  return `Scene file: ${name}.json. Marked objects: ${marked}. Request: ${toPlainLine(request).slice(0, MAX_REQUEST_LENGTH)}`;
}

// Runs Claude's side of the app: a tmux session named "iso", started with "npm run claude".
export class ClaudeTerminal {
  constructor(session = SESSION, command = COMMAND) {
    this.target = `=${session}:`;
    this.command = command;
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
    await run('tmux', ['send-keys', '-t', this.target, '-l', '--', message]);

    // Claude Code treats an Enter that arrives together with the text as part of a paste.
    await delay(ENTER_DELAY_MS);
    await run('tmux', ['send-keys', '-t', this.target, 'Enter']);
  }
}
