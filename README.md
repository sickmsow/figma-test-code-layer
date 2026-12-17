# SITO-E eye studies

Module 2 three-brand test: seven animated eye studies on a 1920×1080 attract screen,
all built on the logo's eye geometry. Keys 1–7 or arrows switch studies (the eyes fold
into the logo's O and open again), Space or click makes SITO-E talk, the pointer acts
as a visitor.

`npm ci && npm run dev`

## Three code layers
Each brand is its own branch, differing only in `src/brand.ts`:
`sitoe-eyes-orange`, `sitoe-eyes-luxury`, `sitoe-eyes-conference`, `sitoe-eyes-joj`.
Use the Tune panel (T) to change colours and animation; "Copy settings" copies
the values as JSON so they can become the defaults in `DEFAULTS` (src/engine.ts).
