import { spawnSync } from 'node:child_process';

import { ClaudeTerminalError, ClaudeTerminal } from './claude-terminal.js';

// Shows Claude's terminal without waiting until it is ready, because Claude may have a question for the user.
async function openClaude() {
  const terminal = new ClaudeTerminal();
  await terminal.openSession();

  const { status } = spawnSync('tmux', terminal.viewArguments({ isInsideTmux: Boolean(process.env.TMUX) }), { stdio: 'inherit' });
  process.exitCode = status ?? 1;
}

openClaude().catch((error) => {
  console.error(error instanceof ClaudeTerminalError ? error.message : error);
  process.exitCode = 1;
});
