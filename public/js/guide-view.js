import { ALL_OBJECTS, DEFAULT_OBJECT_COUNT, GUIDE_STEPS, OBJECT_COUNTS, renderGridSheet, renderGuideStep, renderTraceSheet, simplifyScene } from './draw-guide.js';
import { printSheet } from './export.js';
import { PAPER, renderScene } from './render.js';
import { viewBoxOf } from './view.js';

const VIEW_SETTLE_MS = 150;

const byId = (id) => document.getElementById(id);

// "Draw it": shows the scene as steps to copy onto paper.
export class GuideView {
  constructor(stage) {
    this.stage = stage;
    this.count = DEFAULT_OBJECT_COUNT;
    this.stepIndex = 0;

    byId('guide-steps').replaceChildren(...GUIDE_STEPS.map(({ title }, i) => {
      const item = document.createElement('li');
      item.append(this.createButton(`${i + 1}. ${title}`, () => this.goTo(i)));

      return item;
    }));
    byId('guide-counts').replaceChildren(...OBJECT_COUNTS.map((count) => this.createButton(count === ALL_OBJECTS ? 'All' : count, () => this.setCount(count))));

    byId('guide-back').addEventListener('click', () => this.goTo(this.stepIndex - 1));
    byId('guide-next').addEventListener('click', () => this.goTo(this.stepIndex + 1));
    byId('print-grid').addEventListener('click', () => printSheet(byId('print-sheet'), renderGridSheet()));
    byId('print-trace').addEventListener('click', () => printSheet(byId('print-sheet'), renderTraceSheet(this.drawnScene, this.stage.visiblePart)));
  }

  createButton(label, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', onClick);

    return button;
  }

  start(scene) {
    this.stepIndex = 0;
    this.setScene(scene);
  }

  stop() {
    clearTimeout(this.viewTimer);
  }

  setScene(scene) {
    this.scene = scene;
    this.drawnScene = null;
    this.stage.follow(scene);
    this.update();
  }

  setCount(count) {
    this.count = count;
    this.update();
  }

  goTo(stepIndex) {
    if (stepIndex in GUIDE_STEPS) {
      this.stepIndex = stepIndex;
      this.update();
    }
  }

  // Zooming and panning can bring other objects into view. Waits for a pause, so the view itself moves smoothly.
  followView() {
    clearTimeout(this.viewTimer);
    this.viewTimer = setTimeout(() => {
      if (this.chooseObjects()) {
        this.showStep();
      }
    }, VIEW_SETTLE_MS);
  }

  // Returns whether other objects than before have to be drawn.
  chooseObjects() {
    const { visiblePart } = this.stage;
    const preview = byId('guide-preview');
    const chosen = simplifyScene(this.scene, this.count, visiblePart);
    const shown = this.drawnScene?.objects;
    const isChanged = shown?.length !== chosen.objects.length || chosen.objects.some((object, i) => object !== shown[i]);

    if (isChanged) {
      this.drawnScene = chosen;
      preview.innerHTML = renderScene(chosen, { hasBackground: true });
      this.previewBox = preview.firstChild.getAttribute('viewBox');
    }

    preview.firstChild.setAttribute('viewBox', visiblePart ? viewBoxOf(visiblePart) : this.previewBox);

    return isChanged;
  }

  showStep() {
    this.stage.showLocked(renderGuideStep(this.drawnScene, this.stepIndex), PAPER);
  }

  update() {
    this.chooseObjects();
    this.showStep();

    byId('guide-hint').textContent = GUIDE_STEPS[this.stepIndex].hint;
    byId('guide-back').disabled = this.stepIndex === 0;
    byId('guide-next').disabled = this.stepIndex === GUIDE_STEPS.length - 1;

    document.querySelectorAll('#guide-steps button').forEach((button, i) => button.setAttribute('aria-pressed', i === this.stepIndex));
    document.querySelectorAll('#guide-counts button').forEach((button, i) => button.setAttribute('aria-pressed', OBJECT_COUNTS[i] === this.count));
  }
}
