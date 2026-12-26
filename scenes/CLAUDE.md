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
- `stairs` stand on the lower tile. With `left` they go up to `y - 1`, with `right` to `x - 1`.
- A side has at most 24 tiles. When adding ground at the back, also move the `x` or `y` of all objects.

## Tiles

`g` grass, `p` path, `w` water, `k` planks, `s` sand, `v` paving, `f` floor, `r` rug, `m` moon, `a` pad

## Palettes

- `village`: `meadow`, `autumn`, `winter`
- `harbor`: `nordic`, `lagoon`, `storm`
- `desert`: `noon`, `canyon`, `moonstone`
- `room`: `warm`, `mint`, `midnight`
- `space`: `lunar`, `mars`, `ice`

## Object types

- nature: `tree` 1x1, `pine` 1x1, `bush` 1x1, `rock` 1x1, `palm` 1x1, `cactus` 1x1, `stairs` 1x1, `lamp` 1x1
- village: `house` 2x2, `tall-house` 1x2, `church` 3x2, `windmill` 2x2, `well` 1x1, `stall` 2x1, `fence` 2x1, `hay` 1x1
- harbor: `lighthouse` 2x2, `warehouse` 3x2, `fisher-hut` 2x1, `crane` 2x2, `crates` 1x1, `barrels` 1x1, `boat` 2x1 (water), `sailboat` 2x1 (water), `buoy` 1x1 (water)
- desert: `pyramid` 3x3, `temple` 3x2, `arch` 3x1, `column` 1x1, `broken-column` 1x1, `obelisk` 1x1, `tent` 2x2, `urns` 1x1
- room: `bed` 2x3, `sofa` 2x1, `armchair` 1x1, `desk` 2x1, `bookshelf` 2x1, `wardrobe` 2x1, `fireplace` 2x1, `coffee-table` 1x1, `plant` 1x1, `floor-lamp` 1x1, `cat` 1x1
- space: `glass-dome` 3x3, `rocket` 2x2, `habitat` 2x2, `solar-panel` 2x1, `dish` 1x1, `rover` 2x1, `tanks` 1x1, `crystal` 1x1, `crater` 2x2, `astronaut` 1x1
