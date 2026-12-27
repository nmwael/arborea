# Companions

Forty original companions can be recruited across the ten islands — eight per class. Press `j` to recruit the next available companion into the first empty party slot.

## Roster by island

Companions are distributed across the islands:

- **Saltwatch** — starting coast companions
- **Thornhollow** — briar and glasshouse dwellers
- **Emberfall** — forge and vent-wardens
- **Stillmere, Bonegate, Glassharbor, Mournhaven** — wild island companions
- **Highmarch, Lumenfall, Briarwick** — city companions (inns, shops, markets)

Six companions are met in inns, twenty-four outdoors, and ten in dungeon or interior pockets.

## Recruitment

Walk up to a companion and press `j`. They join the first empty party slot (slots 1–5), their portrait appears in the party strip, and a confirm/deny audio cue plays. Only slot 1 is active in combat; the rest wait in reserve.

## Classes

Eight classes, eight companions each — the full roster is defined in `docs/lore/characters/` with one file per island.

## Design note

Companions and their portraits are content data. Portraits are generated through the GPU portrait pipeline and stored at `public/portraits/<slug>.png`, resolved in-game through the `PORTRAIT_URLS` map in `src/content/slice.ts`.
