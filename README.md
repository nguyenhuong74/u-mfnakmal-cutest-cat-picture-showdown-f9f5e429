[![make.fun](https://make.fun/badge/makefun.svg)](https://make.fun)
[![competition](https://make.fun/badge/competition/u-mfnakmal-cutest-cat-picture-showdown-f9f5e429.svg)](https://make.fun/competitions/u-mfnakmal-cutest-cat-picture-showdown-f9f5e429)
[![prize $2](https://make.fun/badge/prize/2-usd.svg)](https://make.fun/competitions/u-mfnakmal-cutest-cat-picture-showdown-f9f5e429)

# Cutest Cat Picture Showdown — Tiny Kitten in a Box

A tiny orange kitten curled up in a cardboard box, paws draped over the rim,
big amber eyes looking straight at you, a pink yarn ball waiting beside the
box and little hearts floating in the warm afternoon light. The whole picture
is drawn programmatically — pixel by pixel, with the program's own PNG
encoder — no image assets, no network, no randomness.

## Run

```sh
node main.ts
```

This writes a 1024x1024 PNG to `/output/entry.png` (or
`$MAKEFUN_OUTPUT_DIR/entry.png` when set). Run it twice and the output is
byte-identical.

## How it works

`main.ts` (Node 22, standard library only) keeps a 1024x1024 RGB buffer,
draws the scene with small shape helpers (ellipses, triangles, thick lines,
deterministic fur speckle) and encodes the PNG itself: CRC32, IHDR/IDAT/IEND
chunks, zlib deflate with an Up filter per row.

Built for [make.fun](https://make.fun/?ref=6nfavmbn).
