import { api } from './api.js';
import { renderScene } from './render.js';
import { sceneErrors } from './scene.js';

const byId = (id) => document.getElementById(id);

function createCard({ name, modified, scene }, onOpen) {
  const card = document.createElement('button');
  const isUsable = scene !== null && sceneErrors(scene).length === 0;
  card.type = 'button';
  card.disabled = !isUsable;
  card.innerHTML = isUsable ? renderScene(scene, { hasBackground: true }) : '';

  const title = document.createElement('strong');
  title.textContent = name;

  const details = document.createElement('span');
  details.className = 'hint';
  details.textContent = isUsable ? new Date(modified).toLocaleString() : `${name}.json has errors and cannot be shown.`;

  card.append(title, details);
  card.addEventListener('click', () => onOpen(name, scene));

  return card;
}

export async function openLibrary(onOpen) {
  const dialog = byId('library');
  const items = byId('library-items');
  const scenes = await api.listScenes();

  const cards = scenes.map((entry) => createCard(entry, (name, scene) => {
    dialog.close();
    onOpen(name, scene);
  }));

  if (cards.length) {
    items.replaceChildren(...cards);
  } else {
    items.textContent = 'No saved scenes yet. Save one and it shows up here.';
  }

  byId('close-library').onclick = () => dialog.close();
  dialog.showModal();
}
