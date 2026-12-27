import { api } from './api.js';

const byId = (id) => document.getElementById(id);
const STATUS_INTERVAL_MS = 5000;
const VIEW_COMMAND = 'npm run claude';

// Prompt box that types into Claude's terminal. Only this box depends on Claude running.
export class ClaudeBox {
  constructor(editor, { ensureSaved, onSent, onError }) {
    this.editor = editor;
    this.ensureSaved = ensureSaved;
    this.onSent = onSent;
    this.onError = onError;
    this.isStarting = false;

    byId('claude-form').addEventListener('submit', (event) => {
      event.preventDefault();
      this.send();
    });
    byId('claude-start').addEventListener('click', () => this.start());

    this.checkStatus();
    setInterval(() => this.checkStatus(), STATUS_INTERVAL_MS);
  }

  updateScope() {
    const { markedIds } = this.editor;
    byId('claude-scope').textContent = markedIds.length ? markedIds.join(', ') : 'the whole scene';
  }

  async checkStatus() {
    const isRunning = await api.claudeStatus().then((status) => status.isRunning, () => false);

    // A start shows its own status until it is done.
    if (this.isStarting) {
      return;
    }

    this.showStatus({ isRunning, message: isRunning ? `Watch Claude in a terminal: <code>${VIEW_COMMAND}</code>` : 'Claude is not running.' });
  }

  showStatus({ isRunning, message }) {
    const startButton = byId('claude-start');

    byId('claude-request').disabled = !isRunning;
    byId('claude-send').disabled = !isRunning;
    byId('claude-status').innerHTML = message;
    startButton.hidden = isRunning;
    startButton.disabled = this.isStarting;
  }

  async start() {
    this.isStarting = true;
    this.showStatus({ isRunning: false, message: 'Claude is starting…' });

    try {
      await api.startClaude();
    } catch (error) {
      this.onError(error);
    }

    this.isStarting = false;
    await this.checkStatus();
  }

  async send() {
    const input = byId('claude-request');
    const request = input.value.trim();

    if (!request) {
      return;
    }

    try {
      const isSaved = await this.ensureSaved();

      if (!isSaved) {
        return;
      }

      await api.sendPrompt({ name: this.editor.name, markedIds: this.editor.markedIds, request });
      input.value = '';
      this.onSent();
    } catch (error) {
      this.onError(error);
    }
  }
}
