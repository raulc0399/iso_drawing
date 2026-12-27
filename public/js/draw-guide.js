import { isoGridPath, UNIT } from './iso.js';
import { OBJECT_TYPES } from './objects/index.js';
import { boundsOf, boxParts, hatchDefs, inkStyle, paintScene, PAPER, svgDocument } from './render.js';
import { objectArea, visibleShare } from './view.js';

export const ALL_OBJECTS = Infinity;
export const OBJECT_COUNTS = [3, 6, 12, ALL_OBJECTS];
export const DEFAULT_OBJECT_COUNT = ALL_OBJECTS;

const INK = '#22305c';
const EARLIER_INK = '#9aa5c4';
const PENCIL_BLUE = '#5aa9d6';
const GRID_BLUE = '#cfe4f1';
const TRACE_INK = '#b9c4dc';

// A4 landscape inside 8 mm margins; one unit in the SVG is one millimeter.
const SHEET = { x: 0, y: 0, width: 281, height: 194 };
const SHEET_GRID_MM = 10;
const TRACE_LINE_WIDTH = 0.9;
const MAX_TRACE_LINE_MM = 0.5;

function gridLines(bounds, spacing, width) {
  return `<path d="${isoGridPath(bounds, spacing)}" fill="none" stroke="${GRID_BLUE}" stroke-width="${width}"/>`;
}

function boxOverlay(scene) {
  const outlines = scene.objects.flatMap((object) => boxParts(scene, object)).map(({ d }) => d).join('');

  return `<path d="${outlines}" fill="none" stroke="${PENCIL_BLUE}" stroke-width=".8" stroke-dasharray="3 3" stroke-opacity=".8"/>`;
}

export const GUIDE_STEPS = [
  {
    title: 'Grid',
    hint: 'Draw the iso grid, then the edge of the ground on top of it. All slanted lines run at 30°.',
    paint: (scene) => paintScene({ ...scene, objects: [] }, inkStyle({ outline: INK })),
  },
  {
    title: 'Rough boxes',
    hint: 'Draw one light box per object. Start at the front, so you can skip lines that are hidden behind a box.',
    paint: (scene) => paintScene(scene, inkStyle({ outline: PENCIL_BLUE }), boxParts),
  },
  {
    title: 'Outlines',
    hint: 'Draw the main shapes inside the boxes. The dashed boxes show where each shape has to fit.',
    paint: (scene) => paintScene(scene, inkStyle({ outline: INK })) + boxOverlay(scene),
  },
  {
    title: 'Details',
    hint: 'Add the dark lines: doors, windows, boards and small parts. The pale lines are already on your paper.',
    paint: (scene) => paintScene(scene, inkStyle({ outline: EARLIER_INK, detail: INK })),
  },
  {
    title: 'Shading',
    hint: 'Light comes from the upper left. Leave the tops white, hatch left sides loosely and right sides densely.',
    paint: (scene) => paintScene(scene, inkStyle({ outline: INK, detail: INK, isHatched: true })),
  },
];

// Keeps the biggest objects, so an easier drawing still has the main shapes. With a visible part, objects count as far as they are in it.
export function simplifyScene(scene, count, visiblePart = null) {
  if (count === ALL_OBJECTS) {
    return scene;
  }

  const volume = ({ type }) => OBJECT_TYPES[type].size[0] * OBJECT_TYPES[type].size[1] * OBJECT_TYPES[type].height;
  const visible = scene.objects
    .map((object) => ({ object, share: visiblePart ? visibleShare(objectArea(scene, object), visiblePart) : 1 }))
    .filter(({ share }) => share > 0);
  const kept = visible.sort((a, b) => volume(b.object) * b.share - volume(a.object) * a.share).slice(0, count).map(({ object }) => object);

  return { ...scene, objects: scene.objects.filter((object) => kept.includes(object)) };
}

// The grid reaches beyond the scene, so it also fills a view with other proportions.
export function renderGuideStep(scene, stepIndex) {
  const bounds = boundsOf(scene, { hasGroundShadow: false });
  const { x, y, width, height } = bounds;
  const gridArea = { x: x - width, y: y - height, width: width * 3, height: height * 3 };
  const content = gridLines(gridArea, UNIT, 0.8) + GUIDE_STEPS[stepIndex].paint(scene);

  return svgDocument(bounds, content, { defs: hatchDefs(EARLIER_INK) });
}

export function renderGridSheet() {
  return svgDocument(SHEET, gridLines(SHEET, SHEET_GRID_MM, 0.2));
}

export function renderTraceSheet(scene, visiblePart = null) {
  const area = visiblePart ?? boundsOf(scene, { hasGroundShadow: false });
  const unitsPerMm = Math.max(area.width / SHEET.width, area.height / SHEET.height);
  const width = Math.min(TRACE_LINE_WIDTH, MAX_TRACE_LINE_MM * unitsPerMm);

  return svgDocument(area, paintScene(scene, inkStyle({ outline: TRACE_INK, detail: TRACE_INK, width })));
}
