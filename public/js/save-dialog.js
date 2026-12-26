const byId = (id) => document.getElementById(id);

function toFileName(text) {
  return text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Asks for a name until save(name) succeeds. Resolves to the name, or null when cancelled.
export function askForName({ title, suggestion, save }) {
  const dialog = byId('save-dialog');
  const input = byId('save-name');
  const error = byId('save-error');

  byId('save-title').textContent = title;
  input.value = suggestion;
  error.textContent = '';
  dialog.showModal();
  input.select();

  return new Promise((resolve) => {
    let savedName = null;

    byId('save-form').onsubmit = async (event) => {
      event.preventDefault();
      const name = toFileName(input.value);

      if (!name) {
        error.textContent = 'Use at least one letter or number.';

        return;
      }

      try {
        await save(name);
        savedName = name;
        dialog.close();
      } catch (problem) {
        error.textContent = problem.message;
      }
    };

    byId('save-cancel').onclick = () => dialog.close();
    dialog.onclose = () => resolve(savedName);
  });
}
