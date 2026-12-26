import { api } from './api.js';

const byId = (id) => document.getElementById(id);
const STATUS_INTERVAL_MS = 5000;
const START_COMMAND = 'npm run claude';

// Prompt box that types into Claude's terminal. Only this box depends on Claude running.
export class ClaudeBox {
  constructor(editor, { ensureSaved, onSent, onError }) {
    this.editor = editor;
    this.ensureSaved = ensureSaved;
    this.onSent = onSent;
    this.onError = onError;

    byId('claude-form').addEventListener('submit', (event) => {
      event.preventDefault();
      this.send();
    });

    this.checkStatus();
    setInterval(() => this.checkStatus(), STATUS_INTERVAL_MS);
  }

  updateScope() {
    const { markedIds } = this.editor;
    byId('claude-scope').textContent = markedIds.length ? markedIds.join(', ') : 'the whole scene';
  }

  async checkStatus() {
    const isRunning = await api.claudeStatus().then((status) => status.isRunning, () => false);
    const status = byId('claude-status');

    byId('claude-request').disabled = !isRunning;
    byId('claude-send').disabled = !isRunning;
    status.hidden = isRunning;
    status.innerHTML = `Claude is not running. Start it in a terminal in the container: <code>${START_COMMAND}</code>`;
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
