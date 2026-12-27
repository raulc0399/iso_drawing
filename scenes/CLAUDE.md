# Scene files

This folder holds the scenes of the Iso scenes app, one `<name>.json` per scene. The app types messages like this into this terminal:

`Scene file: harbor-12.json. Marked objects: boat-1, crates-2. Request: make these bigger`

## How to handle a request

- Pressing "Send" in the app is the approval. Edit the scene file directly, without presenting a plan first.
- Read the scene file, make the change and save it. The app shows the new version by itself, and the user can undo it there.
- Only edit the scene file named in the message. If the request needs something the format cannot do, say so instead of changing other files.
- "These" or "this" means the marked objects. With "none" marked, the request is about the whole scene.
- Keep everything the request does not mention, including the `id` of existing objects.
- Answer in one or two lines.

## Format

- `theme`, `size`, `seed`: where the scene came from. Leave them as they are.
- `palette`: colors of the scene, has to belong to the theme (see below).
- `time`: `day` or `night`.
- `ground`: rows of tile letters. The first row is `y` 0, the first letter in a row is `x` 0. `.` is no ground.
- `levels`: same rows and columns as `ground`, height of each tile from 0 to 3.
- `objects`: list of objects.
  - `id`: unique, `<type>-<number>`.
  - `type`: see below.
  - `x`, `y`: whole numbers, the tile at the back corner of the object.
  - `facing`: `left` or `right`. `right` swaps width and depth.
  - `color`: 0 to 4 for a palette color, or a color like `"#d9604a"`.

On screen `x` runs to the lower right and `y` to the lower left. Low `x` and `y` are at the back, so put tall objects there.

## Placement rules

- Sizes are width x depth for `facing: left`. The object covers `x` to `x + width - 1` and `y` to `y + depth - 1`.
- All covered tiles need ground and the same level. Objects must not overlap.
- Objects marked (water) only stand on `w` tiles, all others never do.
- Objects marked (flying) may be above everything else, but not overlap each other.
- `stairs` stand on the lower tile. With `left` they go up to `y - 1`, with `right` to `x - 1`.
- A side has at most 48 tiles. When adding ground at the back, also move the `x` or `y` of all objects.

## City

- Roads (`d`) are 1 to 3 tiles wide, one lane per tile. The last road tile before a junction is a crossing (`x`).
- `taxi`, `car`, `bus` and `truck` stand on `d` tiles, with `left` on roads along `x` and `right` on roads along `y`. The app shows them from the front or from behind, as traffic keeps to the right.
- `elevated-track` and `elevated-train` form one line without gaps on the middle lane of a road with 3 lanes.
- Buildings stand on `v`, parks are `l`, and `n` belongs to people, `street-tree`, `lamp`, `kiosk` and `traffic-light`.
- The number in the `id` picks the look of a building, `car`, `people` or `street-tree`, so give neighbors different numbers.

## Tiles

`g` grass, `p` path, `w` water, `k` planks, `s` sand, `v` paving, `f` floor, `r` rug, `m` moon, `a` pad, `d` road, `x` zebra crossing, `n` sidewalk, `l` park

## Palettes

- `village`: `meadow`, `autumn`, `winter`
- `harbor`: `nordic`, `lagoon`, `storm`
- `city`: `downtown`, `sundown`, `harborfront`
- `room`: `warm`, `mint`, `midnight`
- `space`: `lunar`, `mars`, `ice`

## Object types

- nature: `tree` 1x1, `pine` 1x1, `bush` 1x1, `rock` 1x1, `palm` 1x1, `cactus` 1x1, `stairs` 1x1, `lamp` 1x1
- village: `house` 2x2, `tall-house` 1x2, `church` 3x2, `windmill` 2x2, `well` 1x1, `stall` 2x1, `fence` 2x1, `hay` 1x1
- harbor: `lighthouse` 2x2, `warehouse` 3x2, `fisher-hut` 2x1, `crane` 2x2, `crates` 1x1, `barrels` 1x1, `boat` 2x1 (water), `sailboat` 2x1 (water), `buoy` 1x1 (water)
- city: `glass-tower` 3x3, `brick-block` 2x2, `roof-garden` 2x2, `row-house` 1x2, `corner-shop` 2x2, `scaffolding` 2x2, `apartments` 2x3, `rooftop-bar` 2x2
- streets: `taxi` 2x1, `car` 2x1, `bus` 3x1, `truck` 3x1, `elevated-train` 3x1, `elevated-track` 3x1, `traffic-light` 1x1, `people` 1x1, `cafe` 2x1, `fountain` 2x2, `basketball-court` 3x2, `street-tree` 1x1, `kiosk` 1x1, `blimp` 4x2 (flying), `balloon` 2x2 (flying), `helicopter` 2x2 (flying)
- room: `bed` 2x3, `sofa` 2x1, `armchair` 1x1, `desk` 2x1, `bookshelf` 2x1, `wardrobe` 2x1, `fireplace` 2x1, `coffee-table` 1x1, `plant` 1x1, `floor-lamp` 1x1, `cat` 1x1
- space: `glass-dome` 3x3, `rocket` 2x2, `habitat` 2x2, `solar-panel` 2x1, `dish` 1x1, `rover` 2x1, `tanks` 1x1, `crystal` 1x1, `crater` 2x2, `astronaut` 1x1
