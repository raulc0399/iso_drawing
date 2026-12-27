import { api, onSceneFileChange } from './api.js';
import { ClaudeBox } from './claude-box.js';
import { Editor } from './editor.js';
import { downloadPng, downloadSvg } from './export.js';
import { SIDES, SIZES, createScene, extendScene, shuffleColors } from './generator.js';
import { GuideView } from './guide-view.js';
import { openLibrary } from './library.js';
import { OBJECT_GROUPS, OBJECT_TYPES } from './objects/index.js';
import { PALETTES } from './palettes.js';
import { randomSeed } from './random.js';
import { renderObject, renderScene } from './render.js';
import { askForName } from './save-dialog.js';
import { MAX_SIDE, TIMES, addObject, colorsFor, moveObjects, placementWarnings, recolorObjects, removeObjects, sceneErrors, swapObjects, turnObjects } from './scene.js';
import { Stage } from './stage.js';
import { THEMES } from './themes.js';

const TOAST_MS = 4500;
const ARROW_MOVES = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
const TIME_LABELS = { day: 'Day', night: 'Night' };
const GROUP_LABELS = { nature: 'Nature and streets', city: 'City buildings', streets: 'City streets' };
const DEFAULT_SIZE = 'medium';
const ZOOM_STEP = 1.5;

const byId = (id) => document.getElementById(id);
const onClick = (id, handler) => byId(id).addEventListener('click', handler);

const editor = new Editor(update);
const stage = new Stage(byId('stage'), editor, { onPlace: placeObject, onView: updateZoom });
const guide = new GuideView(stage);
const claudeBox = new ClaudeBox(editor, {
  ensureSaved,
  onSent: () => showToast('Sent to Claude. The scene updates when Claude has changed the file.'),
  onError: (error) => showToast(error.message),
});

let toastTimer = null;
let shownCatalog = '';
let shownTheme = '';

function showToast(message) {
  const toast = byId('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, TOAST_MS);
}

function suggestedName() {
  return editor.name ?? `${editor.scene.theme}-${editor.scene.seed}`;
}

/* Generating */

function generate(settings) {
  const { theme, size } = editor.scene ?? { theme: Object.keys(THEMES)[0], size: DEFAULT_SIZE };
  editor.open(createScene({ theme, size, seed: randomSeed(), ...settings }), null);
}

function extend(side) {
  const extended = extendScene(editor.scene, side);

  if (extended) {
    editor.change(extended);
  } else {
    showToast(`A scene can have at most ${MAX_SIDE} tiles per side.`);
  }
}

/* Changing marked objects */

function changeMarked(change) {
  const changed = change(editor.scene, editor.markedIds);

  if (changed) {
    editor.change(changed);
  } else {
    showToast('That does not fit there.');
  }
}

function swapMarked(type) {
  const swapped = swapObjects(editor.scene, editor.markedIds, type);

  if (swapped) {
    editor.change(swapped.scene, { markedIds: swapped.ids });
  } else {
    showToast(`${OBJECT_TYPES[type].label} does not fit there.`);
  }
}

function placeObject(object) {
  const changed = addObject(editor.scene, object);

  if (changed) {
    editor.change(changed);
  } else {
    showToast(`${OBJECT_TYPES[object.type].label} does not fit there.`);
  }
}

function setPlacing(type) {
  if (stage.placing) {
    byId('toast').hidden = true;
  }

  stage.setPlacing(type);

  if (type) {
    editor.mark([]);
    showToast('Click a tile to place it. R turns it, Esc stops.');
  }

  updateCatalog();
}

/* Saving */

async function saveToFile() {
  const { name, scene } = editor;
  await api.updateScene(name, scene);
  editor.markSaved(name, scene);
  update();
}

async function saveUnderNewName(title, suggestion) {
  const { scene } = editor;

  const name = await askForName({ title, suggestion, save: (newName) => api.createScene(newName, scene) });

  if (name) {
    editor.markSaved(name, scene);
    editor.show(scene, name, editor.markedIds);
  }

  return name !== null;
}

async function ensureSaved() {
  if (editor.name === null) {
    return saveUnderNewName('Save the scene, so Claude can open it', suggestedName());
  }

  if (!editor.isSaved) {
    await saveToFile();
  }

  return true;
}

async function save() {
  if (editor.name === null) {
    await saveUnderNewName('Save scene', suggestedName());
  } else {
    await saveToFile();
    showToast(`Saved as ${editor.name}.`);
  }
}

function openScene(name, scene) {
  editor.markSaved(name, scene);
  editor.open(scene, name);
}

// Claude, or a text editor, changed a scene file.
async function handleFileChange(name) {
  if (name !== editor.name) {
    return;
  }

  const scene = await api.readScene(name);

  if (editor.isSavedVersion(name, scene) || name !== editor.name) {
    return;
  }

  const errors = sceneErrors(scene);

  if (errors.length) {
    showToast(`The changed ${name}.json cannot be shown: ${errors.join('; ')}.`);

    return;
  }

  editor.markSaved(name, scene);
  editor.change(scene);

  const warnings = placementWarnings(scene);
  showToast(warnings.length ? `The scene was updated, but ${warnings.join('; ')}.` : 'The scene was updated. Undo brings back the version before.');
}

function reportErrors(action) {
  return async (...parameters) => {
    try {
      await action(...parameters);
    } catch (error) {
      showToast(error.message);
    }
  };
}

/* Drawing steps */

function setDrawing(isDrawing) {
  setPlacing(null);
  document.body.classList.toggle('is-drawing', isDrawing);

  if (isDrawing) {
    guide.start(editor.scene);
  } else {
    guide.stop();
    stage.unlock();
    update();
  }

  updateTime();
}

/* Showing the current state */

function createChoice(label, choose) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', choose);

  return button;
}

function showChoices(id, options, current) {
  byId(id).replaceChildren(...options.map(({ value, label, colors, choose }) => {
    const button = createChoice(label, choose);
    button.setAttribute('aria-pressed', value === current);

    if (colors) {
      const strip = document.createElement('span');
      strip.className = 'palette-colors';
      strip.append(...colors.map((color) => {
        const block = document.createElement('i');
        block.style.background = color;

        return block;
      }));
      button.append(strip);
    }

    return button;
  }));
}

// Rebuilding the buttons would drop keyboard focus, so it goes back to the same position.
function keepFocus(rebuild) {
  const focused = document.activeElement;
  const container = focused?.closest('.choices, .swatches, .catalog');
  const position = container ? [...container.children].indexOf(focused) : -1;

  rebuild();

  if (position >= 0 && !container.contains(document.activeElement)) {
    container.children[position]?.focus();
  }
}

function updateScenePanel() {
  const { scene } = editor;

  showChoices('themes', Object.entries(THEMES).map(([value, { label }]) => ({ value, label, choose: () => generate({ theme: value }) })), scene.theme);
  showChoices('sizes', Object.entries(SIZES).map(([value, { label }]) => ({ value, label, choose: () => generate({ size: value }) })), scene.size);
  showChoices('palettes', Object.entries(PALETTES[scene.theme]).map(([value, { label, main }]) => ({ value, label, colors: main, choose: () => editor.change({ ...scene, palette: value }) })), scene.palette);
  showChoices('times', TIMES.map((value) => ({ value, label: TIME_LABELS[value], choose: () => editor.change({ ...scene, time: value }) })), scene.time);
  byId('seed').value = scene.seed;
}

function updateMarkedPanel() {
  const { scene, markedIds } = editor;
  const marked = scene.objects.filter(({ id }) => markedIds.includes(id));
  byId('marked-panel').hidden = marked.length === 0;
  byId('mark-hint').hidden = marked.length > 0;

  if (!marked.length) {
    return;
  }

  byId('marked-names').textContent = markedIds.join(', ');

  const first = marked[0];
  const swatches = colorsFor(scene, first.type).map((color, i) => {
    const button = createChoice('', () => changeMarked((current, ids) => recolorObjects(current, ids, i)));
    button.style.background = color;
    button.setAttribute('aria-label', `Color ${i + 1}`);
    button.setAttribute('aria-pressed', first.color === i);

    return button;
  });

  const custom = document.createElement('input');
  custom.type = 'color';
  custom.setAttribute('aria-label', 'Own color');
  custom.value = typeof first.color === 'string' ? first.color : colorsFor(scene, first.type)[first.color % swatches.length];
  custom.addEventListener('change', () => changeMarked((current, ids) => recolorObjects(current, ids, custom.value)));

  byId('object-colors').replaceChildren(...swatches, custom);
  byId('swap').value = marked.every(({ type }) => type === first.type) ? first.type : '';
}

function updateCatalog() {
  const { scene } = editor;

  if (scene.theme !== shownTheme) {
    shownTheme = scene.theme;
    byId('group').value = scene.theme;
  }

  const group = byId('group').value;
  const catalog = byId('catalog');
  const content = `${group} ${scene.theme} ${scene.palette}`;

  if (content !== shownCatalog) {
    shownCatalog = content;
    catalog.replaceChildren(...Object.entries(OBJECT_GROUPS[group]).map(([type, { label }]) => {
      const button = createChoice(label, () => setPlacing(stage.placing?.type === type ? null : type));
      button.dataset.type = type;
      button.insertAdjacentHTML('afterbegin', renderObject(scene, type));

      return button;
    }));
  }

  for (const button of catalog.children) {
    button.setAttribute('aria-pressed', button.dataset.type === stage.placing?.type);
  }
}

// The controls turn dark with a night scene, but never around the white drawing paper.
function updateTime() {
  document.body.classList.toggle('is-night', editor.scene.time === 'night' && !document.body.classList.contains('is-drawing'));
}

function updateZoom() {
  byId('zoom-out').disabled = stage.isFitted;
  byId('zoom-in').disabled = stage.isClosest;

  if (document.body.classList.contains('is-drawing')) {
    guide.followView();
  }
}

function update() {
  const { name, isSaved, canUndo } = editor;
  byId('scene-name').textContent = suggestedName();
  byId('scene-state').textContent = name === null ? 'not saved' : isSaved ? 'saved' : 'unsaved changes';
  byId('undo').disabled = !canUndo;
  byId('save').disabled = isSaved;

  if (document.body.classList.contains('is-drawing')) {
    guide.setScene(editor.scene);
  } else {
    stage.draw();
  }

  keepFocus(() => {
    updateScenePanel();
    updateMarkedPanel();
    updateCatalog();
  });
  claudeBox.updateScope();
  updateTime();
}

/* Wiring */

function groupLabel(group) {
  return GROUP_LABELS[group] ?? THEMES[group].label;
}

function createOption(value, label) {
  return new Option(label, value);
}

function fillObjectSelects() {
  byId('group').replaceChildren(...Object.keys(OBJECT_GROUPS).map((group) => createOption(group, groupLabel(group))));

  byId('swap').replaceChildren(...Object.entries(OBJECT_GROUPS).map(([group, types]) => {
    const options = document.createElement('optgroup');
    options.label = groupLabel(group);
    options.append(...Object.entries(types).map(([type, { label }]) => createOption(type, label)));

    return options;
  }));
}

function handleKey(event) {
  const isTyping = event.target.closest('input, select, textarea, dialog[open]');

  if (isTyping || document.body.classList.contains('is-drawing')) {
    return;
  }

  const hasMarks = editor.markedIds.length > 0;

  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    editor.undo();
  } else if (event.ctrlKey || event.metaKey || event.altKey) {
    return;
  } else if (event.key === 'Escape') {
    setPlacing(null);
    editor.mark([]);
  } else if (event.key.toLowerCase() === 'r' && stage.placing) {
    stage.turnPlacing();
  } else if (event.key.toLowerCase() === 'r' && hasMarks) {
    changeMarked(turnObjects);
  } else if (['Delete', 'Backspace'].includes(event.key) && hasMarks) {
    changeMarked(removeObjects);
  } else if (event.key in ARROW_MOVES && hasMarks) {
    event.preventDefault();
    changeMarked((scene, ids) => moveObjects(scene, ids, ...ARROW_MOVES[event.key]));
  }
}

function connectControls() {
  onClick('new-scene', () => generate());
  onClick('undo', () => editor.undo());
  onClick('save', reportErrors(save));
  onClick('save-copy', reportErrors(() => saveUnderNewName('Save as copy', `${suggestedName()}-copy`)));
  onClick('open-library', reportErrors(() => openLibrary(openScene)));
  onClick('start-drawing', () => setDrawing(true));
  onClick('stop-drawing', () => setDrawing(false));
  onClick('zoom-in', () => stage.zoomBy(ZOOM_STEP));
  onClick('zoom-out', () => stage.zoomBy(1 / ZOOM_STEP));
  onClick('zoom-fit', () => stage.fit());
  onClick('new-colors', () => editor.change(shuffleColors(editor.scene, randomSeed())));
  onClick('turn', () => changeMarked(turnObjects));
  onClick('delete', () => changeMarked(removeObjects));
  onClick('clear-marks', () => editor.mark([]));
  onClick('export-svg', () => downloadSvg(renderScene(editor.scene, { hasBackground: true }), suggestedName()));
  onClick('export-png', reportErrors(() => downloadPng(renderScene(editor.scene, { hasBackground: true }), suggestedName())));

  byId('seed-form').addEventListener('submit', (event) => {
    event.preventDefault();
    generate({ seed: byId('seed').valueAsNumber });
  });
  byId('swap').addEventListener('change', (event) => swapMarked(event.target.value));
  byId('group').addEventListener('change', updateCatalog);
  byId('sides').replaceChildren(...Object.entries(SIDES).map(([side, { label }]) => createChoice(label, () => extend(side))));

  document.addEventListener('keydown', handleKey);
  onSceneFileChange(reportErrors(handleFileChange));
  window.addEventListener('beforeunload', (event) => {
    if (editor.name !== null && !editor.isSaved) {
      event.preventDefault();
    }
  });
}

fillObjectSelects();
connectControls();
generate();
