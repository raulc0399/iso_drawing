import { unprojectDelta } from './iso.js';
import { backgroundOf, boundsOf, renderMarks, renderScene } from './render.js';
import { footprintOf, moveObjects, placementProblem } from './scene.js';
import { followScene, minWidthOf, panArea, viewBoxOf, visibleArea, wheelFactor, zoomArea } from './view.js';

const MARK_COLOR = '#e4572e';
const PLACE_COLOR = '#2f7fb0';
const DRAG_THRESHOLD_PX = 5;

function middleOf([a, b]) {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function distanceOf([a, b]) {
  return Math.max(Math.hypot(a.x - b.x, a.y - b.y), 1);
}

// Shows the scene and turns pointer input into marking, moving and placing objects, zooming and panning.
export class Stage {
  constructor(element, editor, { onPlace, onView }) {
    this.element = element;
    this.editor = editor;
    this.onPlace = onPlace;
    this.onView = onView;
    this.placing = null;
    this.drag = null;
    this.pointers = new Map();
    this.isLocked = false;
    this.isFitted = true;
    this.isClosest = false;

    element.addEventListener('pointerdown', (event) => this.startPointer(event));
    element.addEventListener('pointermove', (event) => this.movePointer(event));
    element.addEventListener('pointerup', (event) => this.endPointer(event));
    element.addEventListener('pointercancel', (event) => this.cancelPointer(event));
    // Also over the zoom buttons, where a trackpad pinch would zoom the page.
    element.parentElement.addEventListener('wheel', (event) => this.turnWheel(event), { passive: false });
  }

  draw() {
    this.follow(this.editor.scene);
    this.render(this.editor.scene);
  }

  render(scene) {
    const marks = renderMarks(scene, this.editor.markedIds, MARK_COLOR);

    // Marking does not change the scene, and drawing a big scene again is slow.
    if (scene === this.renderedScene) {
      this.element.querySelector('.marks').innerHTML = marks;

      return;
    }

    this.showContent(renderScene(scene, { overlay: `<g class="marks">${marks}</g><g class="preview"></g>` }), backgroundOf(scene));
    this.renderedScene = scene;
  }

  // Shows other content, e.g. a drawing step, without any editing.
  showLocked(svg, background) {
    this.isLocked = true;
    this.renderedScene = null;
    this.showContent(svg, background);
  }

  showContent(svg, background) {
    this.element.innerHTML = svg;
    this.element.closest('.stage-area').style.setProperty('--stage', background);
    this.setView(this.view, this.isFitted);
  }

  unlock() {
    this.isLocked = false;
  }

  /* Zoom and pan */

  // Keeps the view when the scene has changed and shows all of it when it is another scene.
  follow(scene) {
    const { sceneNumber } = this.editor;

    if (scene === this.scene) {
      return;
    }

    if (sceneNumber === this.sceneNumber) {
      Object.assign(this, followScene(this, this.scene, scene, this.element.getBoundingClientRect()));
    } else {
      Object.assign(this, { view: boundsOf(scene), isFitted: true, isClosest: false });
    }

    Object.assign(this, { scene, sceneNumber, bounds: boundsOf(scene) });
  }

  // The part of the scene on screen, or null when all of it is shown.
  get visiblePart() {
    return this.isFitted ? null : visibleArea(this.view, this.element.getBoundingClientRect());
  }

  setView(view, isFitted) {
    this.view = view;
    this.isFitted = isFitted;
    this.element.firstChild.setAttribute('viewBox', viewBoxOf(view));
    this.onView();
  }

  fit() {
    this.isClosest = false;
    this.setView(this.bounds, true);
  }

  // Zooms around a position on screen, which then moves by the given pixels.
  changeView({ x, y }, { factor = 1, moveX = 0, moveY = 0 }, box = this.element.getBoundingClientRect()) {
    if (this.isFitted && factor <= 1) {
      return;
    }

    const limits = visibleArea(this.bounds, box);
    const area = visibleArea(this.view, box);
    const scale = box.width / area.width;
    const point = { x: area.x + (x - box.left) / scale, y: area.y + (y - box.top) / scale };
    const minWidth = minWidthOf(limits, box);
    const zoomed = zoomArea(area, factor, point, limits, minWidth);
    const zoomedScale = box.width / zoomed.width;
    const changed = panArea(zoomed, moveX / zoomedScale, moveY / zoomedScale, limits);

    if (changed.width >= limits.width) {
      this.fit();
    } else {
      this.isClosest = changed.width <= minWidth;
      this.setView(changed, false);
    }
  }

  zoomBy(factor) {
    const { left, top, width, height } = this.element.getBoundingClientRect();
    this.changeView({ x: left + width / 2, y: top + height / 2 }, { factor });
  }

  turnWheel(event) {
    event.preventDefault();

    if (!this.drag) {
      this.changeView({ x: event.clientX, y: event.clientY }, { factor: wheelFactor(event) });
    }
  }

  setPlacing(type) {
    this.placing = type ? { type, facing: 'left' } : null;
    this.element.classList.toggle('is-placing', Boolean(type));
    this.showPreview(null);
  }

  turnPlacing() {
    this.placing.facing = this.placing.facing === 'left' ? 'right' : 'left';
    this.showPreview(this.lastTile);
  }

  tileAtEvent({ clientX, clientY }) {
    const tile = document.elementsFromPoint(clientX, clientY).map((element) => element.closest('[data-tile]')).find(Boolean);

    if (!tile) {
      return null;
    }

    const [x, y] = tile.dataset.tile.split(',').map(Number);

    return { x, y };
  }

  // Centers the new object on the tile under the pointer.
  placedObject({ x, y }) {
    const { w, d } = footprintOf({ ...this.placing, x, y });

    return { id: 'preview', ...this.placing, x: x - Math.floor((w - 1) / 2), y: y - Math.floor((d - 1) / 2) };
  }

  showPreview(tile) {
    const preview = this.element.querySelector('.preview');
    this.lastTile = tile;

    if (!preview) {
      return;
    }

    if (!tile || !this.placing) {
      preview.innerHTML = '';

      return;
    }

    const object = this.placedObject(tile);
    const color = placementProblem(this.editor.scene, object) ? MARK_COLOR : PLACE_COLOR;
    preview.innerHTML = renderMarks({ ...this.editor.scene, objects: [object] }, [object.id], color);
  }

  startPointer(event) {
    if (event.button !== 0 || this.pointers.size === 2) {
      return;
    }

    this.element.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    this.box = this.element.getBoundingClientRect();

    if (this.pointers.size === 2) {
      this.beginPinch();

      return;
    }

    const id = this.isLocked || this.placing ? null : event.target.closest('[data-id]')?.dataset.id ?? null;
    this.drag = { id, startX: event.clientX, startY: event.clientY, isMoving: false, moved: null, dx: 0, dy: 0 };
  }

  movePointer(event) {
    const { drag } = this;

    if (!this.pointers.has(event.pointerId)) {
      if (this.placing) {
        this.showPreview(this.tileAtEvent(event));
      }

      return;
    }

    if (this.pointers.size === 2) {
      this.pinch(event);

      return;
    }

    if (!drag.isMoving && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_THRESHOLD_PX) {
      return;
    }

    if (drag.id) {
      this.moveMarked(event);
    } else {
      this.pan(event);
    }
  }

  pan({ pointerId, clientX, clientY }) {
    const last = this.pointers.get(pointerId);
    this.drag.isMoving = true;
    this.element.classList.add('is-panning');
    this.showPreview(null);
    this.changeView(last, { moveX: clientX - last.x, moveY: clientY - last.y }, this.box);
    this.pointers.set(pointerId, { x: clientX, y: clientY });
  }

  // A second finger ends whatever the first one started.
  beginPinch() {
    this.drag = { id: null, isMoving: true };
    this.showPreview(null);

    if (!this.isLocked) {
      this.draw();
    }
  }

  pinch({ pointerId, clientX, clientY }) {
    const before = [...this.pointers.values()];
    this.pointers.set(pointerId, { x: clientX, y: clientY });
    const after = [...this.pointers.values()];

    const from = middleOf(before);
    const to = middleOf(after);
    this.changeView(from, { factor: distanceOf(after) / distanceOf(before), moveX: to.x - from.x, moveY: to.y - from.y }, this.box);
  }

  moveMarked(event) {
    const { drag, editor } = this;

    if (!drag.isMoving) {
      this.beginMove();
    }

    const [dx, dy] = unprojectDelta((event.clientX - drag.startX) / drag.scale, (event.clientY - drag.startY) / drag.scale).map(Math.round);

    if (dx === drag.dx && dy === drag.dy) {
      return;
    }

    const moved = moveObjects(editor.scene, editor.markedIds, dx, dy);

    if (moved) {
      Object.assign(drag, { dx, dy, moved });
      this.render(moved);
    }
  }

  beginMove() {
    const { drag, editor } = this;
    drag.isMoving = true;
    drag.scale = this.element.firstChild.getScreenCTM().a;

    if (!editor.markedIds.includes(drag.id)) {
      editor.mark([drag.id]);
    }
  }

  endPointer(event) {
    const { drag, editor } = this;

    // After a pinch, the finger that is left goes on panning.
    if (!this.pointers.delete(event.pointerId) || this.pointers.size) {
      return;
    }

    this.stopDrag();

    if (drag.isMoving) {
      if (drag.moved && (drag.dx || drag.dy)) {
        editor.change(drag.moved);
      } else if (drag.id) {
        this.draw();
      }

      return;
    }

    if (this.isLocked) {
      return;
    }

    if (this.placing) {
      this.placeAt(event);
    } else if (drag.id) {
      editor.toggleMark(drag.id);
    } else if (editor.markedIds.length) {
      editor.mark([]);
    }
  }

  placeAt(event) {
    const tile = this.tileAtEvent(event);

    if (tile) {
      this.onPlace(this.placedObject(tile));
    }
  }

  stopDrag() {
    this.drag = null;
    this.element.classList.remove('is-panning');
  }

  cancelPointer(event) {
    if (!this.pointers.delete(event.pointerId) || this.pointers.size) {
      return;
    }

    this.stopDrag();

    if (!this.isLocked) {
      this.draw();
    }
  }
}
