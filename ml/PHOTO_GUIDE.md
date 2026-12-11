# Photos to collect for the next training run

The model's weak point is pictures with no civic issue: it has only seen 30 "other"
photos, so a bare wall gets called broken infrastructure.

## 1. Now: "not an issue" photos

Put them in `ml/data/raw/other/`. Aim for 300 or more.

- Plain and painted walls, brick, floors, ceilings
- Classrooms, corridors, rooms, furniture
- Roads, pavements and platforms that are clean and undamaged
- Sky, trees, grass, soil
- Everyday objects, vehicles, food
- Blurry, dark and badly framed shots

Then run `python -m ml.src.data_prep` and retrain (see the README). No code change is needed.

## 2. Later: new cleanliness categories

About 200 photos each, from many different places:

- `litter`: loose rubbish, not a dump
- `spit_stain`: paan or spit stains on walls, stairs, platforms
- `unhygienic_area`: open drains, filthy toilets or corners

These need the category lists in the code updated first.

## Rules

- Take your own photos where you can, on ordinary phones, in different light.
- Do not photograph faces or number plates. Crop or skip them.
- Ask before photographing on private property or where photography is restricted.
- Keep a few places for testing only: never put the same spot in both training and test.
