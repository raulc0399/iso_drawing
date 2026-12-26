import { mkdirSync, watch } from 'node:fs';
import { readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,59}$/;
const EXTENSION = '.json';
const WATCH_DELAY_MS = 150;

export class SceneExistsError extends Error {}

export function isSceneName(name) {
  return NAME_PATTERN.test(name);
}

// Indented like a hand-written file, so Claude and people can edit it easily.
function format(scene) {
  const { objects, ...rest } = scene;
  const lines = objects.map((object) => `    ${JSON.stringify(object)}`).join(',\n');
  const head = JSON.stringify(rest, null, 2).slice(0, -2);

  return `${head},\n  "objects": [${lines ? `\n${lines}\n  ` : ''}]\n}\n`;
}

export class SceneStore {
  constructor(directory) {
    this.directory = directory;
    mkdirSync(directory, { recursive: true });
  }

  fileOf(name) {
    if (!isSceneName(name)) {
      throw new TypeError(`Invalid scene name: ${name}`);
    }

    return path.join(this.directory, name + EXTENSION);
  }

  async read(name) {
    return JSON.parse(await readFile(this.fileOf(name), 'utf8'));
  }

  async write(name, scene, { isNew }) {
    const file = this.fileOf(name);
    const content = format(scene);

    if (isNew) {
      await writeFile(file, content, { flag: 'wx' }).catch((error) => {
        throw error.code === 'EEXIST' ? new SceneExistsError(name) : error;
      });

      return;
    }

    // Write aside and rename, so a crash never leaves half a scene behind.
    const temporary = `${file}.tmp`;
    await writeFile(temporary, content);
    await rename(temporary, file);
  }

  // Newest first. Files that are not valid JSON are listed without a scene.
  async list() {
    const files = await readdir(this.directory);
    const names = files.filter((file) => file.endsWith(EXTENSION)).map((file) => file.slice(0, -EXTENSION.length)).filter(isSceneName);

    const entries = await Promise.all(names.map(async (name) => {
      const { mtimeMs } = await stat(this.fileOf(name));
      const scene = await this.read(name).catch(() => null);

      return { name, modified: mtimeMs, scene };
    }));

    return entries.sort((a, b) => b.modified - a.modified);
  }

  // Calls onChange(name) once a changed scene file has settled.
  watch(onChange) {
    const timers = new Map();

    return watch(this.directory, (_, file) => {
      const name = file?.endsWith(EXTENSION) ? file.slice(0, -EXTENSION.length) : '';

      if (!isSceneName(name)) {
        return;
      }

      clearTimeout(timers.get(name));
      timers.set(name, setTimeout(() => {
        timers.delete(name);
        onChange(name);
      }, WATCH_DELAY_MS));
    });
  }
}
