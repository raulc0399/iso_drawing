import { unprojectDelta } from './iso.js';
import { backgroundOf, renderMarks, renderScene } from './render.js';
import { footprintOf, moveObjects, placementProblem } from './scene.js';

const MARK_COLOR = '#e4572e';
const PLACE_COLOR = '#2f7fb0';
const DRAG_THRESHOLD_PX = 5;

// Shows the scene and turns pointer input into marking, moving and placing objects.
export class Stage {
  constructor(element, editor, { onPlace }) {
    this.element = element;
    this.editor = editor;
    this.onPlace = onPlace;
    this.placing = null;
    this.drag = null;
    this.isLocked = false;

    element.addEventListener('pointerdown', (event) => this.startPointer(event));
    element.addEventListener('pointermove', (event) => this.movePointer(event));
    element.addEventListener('pointerup', (event) => this.endPointer(event));
    element.addEventListener('pointercancel', () => this.cancelDrag());
  }

  draw(scene = this.editor.scene, viewBox = null) {
    const marks = renderMarks(scene, this.editor.markedIds, MARK_COLOR);
    this.element.innerHTML = renderScene(scene, { overlay: `<g>${marks}</g><g class="preview"></g>` });
    this.element.parentElement.style.setProperty('--stage', backgroundOf(scene));

    // The view must not jump while an object is dragged over the edge.
    if (viewBox) {
      this.element.firstChild.setAttribute('viewBox', viewBox);
    }
  }

  // Shows other content, e.g. a drawing step, without any editing.
  showLocked(svg, background) {
    this.isLocked = true;
    this.element.innerHTML = svg;
    this.element.parentElement.style.setProperty('--stage', background);
  }

  unlock() {
    this.isLocked = false;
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
    if (this.isLocked || event.button !== 0) {
      return;
    }

    if (this.placing) {
      const tile = this.tileAtEvent(event);

      if (tile) {
        this.onPlace(this.placedObject(tile));
      }

      return;
    }

    const id = event.target.closest('[data-id]')?.dataset.id ?? null;
    this.element.setPointerCapture(event.pointerId);
    this.drag = { id, startX: event.clientX, startY: event.clientY, isMoving: false, moved: null, dx: 0, dy: 0 };
  }

  movePointer(event) {
    if (this.placing) {
      this.showPreview(this.tileAtEvent(event));

      return;
    }

    if (!this.drag?.id) {
      return;
    }

    const { drag, editor } = this;
    const screenX = event.clientX - drag.startX;
    const screenY = event.clientY - drag.startY;

    if (!drag.isMoving && Math.hypot(screenX, screenY) < DRAG_THRESHOLD_PX) {
      return;
    }

    if (!drag.isMoving) {
      this.beginMove();
    }

    const [dx, dy] = unprojectDelta(screenX / drag.scale, screenY / drag.scale).map(Math.round);

    if (dx === drag.dx && dy === drag.dy) {
      return;
    }

    const moved = moveObjects(editor.scene, editor.markedIds, dx, dy);

    if (moved) {
      Object.assign(drag, { dx, dy, moved });
      this.draw(moved, drag.viewBox);
    }
  }

  beginMove() {
    const { drag, editor } = this;
    const svg = this.element.firstChild;
    drag.isMoving = true;
    drag.viewBox = svg.getAttribute('viewBox');
    drag.scale = svg.getScreenCTM().a;

    if (!editor.markedIds.includes(drag.id)) {
      editor.mark([drag.id]);
    }
  }

  endPointer() {
    const { drag, editor } = this;
    this.drag = null;

    if (!drag) {
      return;
    }

    if (drag.isMoving) {
      if (drag.moved && (drag.dx || drag.dy)) {
        editor.change(drag.moved);
      } else {
        this.draw();
      }

      return;
    }

    if (drag.id) {
      editor.toggleMark(drag.id);
    } else if (editor.markedIds.length) {
      editor.mark([]);
    }
  }

  cancelDrag() {
    this.drag = null;
    this.draw();
  }
}
