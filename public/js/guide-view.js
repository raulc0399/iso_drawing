import { ALL_OBJECTS, DEFAULT_OBJECT_COUNT, GUIDE_STEPS, OBJECT_COUNTS, renderGridSheet, renderGuideStep, renderTraceSheet, simplifyScene } from './draw-guide.js';
import { printSheet } from './export.js';
import { PAPER, renderScene } from './render.js';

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
    byId('print-trace').addEventListener('click', () => printSheet(byId('print-sheet'), renderTraceSheet(this.drawnScene)));
  }

  get drawnScene() {
    return simplifyScene(this.scene, this.count);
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

  setScene(scene) {
    this.scene = scene;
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

  update() {
    const scene = this.drawnScene;
    this.stage.showLocked(renderGuideStep(scene, this.stepIndex), PAPER);

    byId('guide-hint').textContent = GUIDE_STEPS[this.stepIndex].hint;
    byId('guide-preview').innerHTML = renderScene(scene, { hasBackground: true });
    byId('guide-back').disabled = this.stepIndex === 0;
    byId('guide-next').disabled = this.stepIndex === GUIDE_STEPS.length - 1;

    document.querySelectorAll('#guide-steps button').forEach((button, i) => button.setAttribute('aria-pressed', i === this.stepIndex));
    document.querySelectorAll('#guide-counts button').forEach((button, i) => button.setAttribute('aria-pressed', OBJECT_COUNTS[i] === this.count));
  }
}
