const MAX_UNDO_STEPS = 100;

// The open scene with its file name (null until saved), marked objects and undo steps.
export class Editor {
  constructor(onChange) {
    this.onChange = onChange;
    this.name = null;
    this.scene = null;
    this.markedIds = [];
    this.undoSteps = [];
    this.savedTexts = new Map();
  }

  get isSaved() {
    return this.name !== null && this.savedTexts.get(this.name) === JSON.stringify(this.scene);
  }

  get canUndo() {
    return this.undoSteps.length > 0;
  }

  change(scene, { name = this.name, markedIds = this.markedIds } = {}) {
    if (this.scene) {
      this.undoSteps.push({ name: this.name, scene: this.scene });
      this.undoSteps.splice(0, this.undoSteps.length - MAX_UNDO_STEPS);
    }

    this.show(scene, name, markedIds);
  }

  undo() {
    const step = this.undoSteps.pop();

    if (step) {
      this.show(step.scene, step.name, this.markedIds);
    }
  }

  show(scene, name, markedIds) {
    this.scene = scene;
    this.name = name;
    this.markedIds = markedIds.filter((id) => scene.objects.some((object) => object.id === id));
    this.onChange();
  }

  mark(ids) {
    this.markedIds = ids;
    this.onChange();
  }

  toggleMark(id) {
    this.mark(this.markedIds.includes(id) ? this.markedIds.filter((marked) => marked !== id) : [...this.markedIds, id]);
  }

  markSaved(name, scene) {
    this.savedTexts.set(name, JSON.stringify(scene));
  }

  isSavedVersion(name, scene) {
    return this.savedTexts.get(name) === JSON.stringify(scene);
  }
}
