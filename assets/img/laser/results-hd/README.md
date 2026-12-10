# Before/after photos, high-quality set (`results-hd`)

Replaces `/assets/img/laser/results/` for the compare cards on `/laser/`. Same ids, same file-name pattern, new folder.
Every photo is a real client result. Only crop, move, rotate, uniform scale, Lanczos enlargement and a light sharpen were applied. No AI, no retouching, no colour, contrast or tone change (the old set had a levels gain of up to 1.16; this set has none).

## File names

`/assets/img/laser/results-hd/<id>-<before|after>-<width>.avif` and `.webp` for every width in the table, plus one JPEG fallback: `-800.jpg` (square) or `-960.jpg` (wide).
Squares are 1:1, wide ones are 2:1. Both photos of a pair have the same widths.

## Swap in `js/laser-results.js`

1. `var IMG = '/assets/img/laser/results-hd/';`
2. Set each entry's `widths` to the list below.
3. Optional, for AVIF: make `picture()` return a `<picture>` with an AVIF and a WebP `<source>` (same `srcset` pattern and `sizes`) around the `<img>`, whose `src` is the JPEG fallback. The existing CSS (`.cmp-stage img`, `.cmp-after`) works unchanged; the class stays on the `<img>`. Without this step the page keeps working with WebP only.
4. `sizes` stay as they are: square `(max-width:560px) 92vw, (max-width:820px) 46vw, 32vw`; wide `(max-width:820px) 92vw, 64vw`.
5. `width`/`height` attributes: the largest width of the entry (height = width, or width / 2 for wide), as the script already computes.

## Old path to new files

| id | shape | old widths (`results/…webp`) | new widths (`results-hd/…avif` + `.webp`) | JPEG fallback |
|---|---|---|---|---|
| shoulder-colour | sq | 480, 800, 1200 | 480, 800, 1200, 1600 | shoulder-colour-before/after-800.jpg |
| shoulder-script | sq | 480, 800, 1200 | 480, 800, 1200 | shoulder-script-before/after-800.jpg |
| shoulder-gecko | sq | 480, 800, 1200 | 480, 800, 1200, 1600 | shoulder-gecko-before/after-800.jpg |
| lower-back-butterfly | wide | 640, 960, 1280 | 640, 960, 1280, 1920, 2560 | lower-back-butterfly-before/after-960.jpg |
| back-fairy | sq | 480, 800 | 480, 800 | back-fairy-before/after-800.jpg |
| forearm-kiwi | sq | 480, 800, 1200 | 480, 800, 1200 | forearm-kiwi-before/after-800.jpg |
| ankle-stars | wide | 640, 960, 1280 | 640, 960, 1280, 1920, 2560 | ankle-stars-before/after-960.jpg |
| hand-rose | sq | 480, 800 | 480, 800, 1200 | hand-rose-before/after-800.jpg |
| belly-swirl | sq | 480, 800 | 480, 800 | belly-swirl-before/after-800.jpg |
| shoulder-dragonfly | sq | 480, 800 | 480, 800, 1200 | shoulder-dragonfly-before/after-800.jpg |
| arm-spiderweb | sq | 480, 800 | 480, 800 | arm-spiderweb-before/after-800.jpg |
| ribs-lettering | sq | 480, 800, 1200 | 480, 800, 1200, 1600 | ribs-lettering-before/after-800.jpg |
| back-wolf | sq | 480, 800 | 480, 800 | back-wolf-before/after-800.jpg |
| wrist-heart | sq | 480, 800 | 480, 800, 1200 | wrist-heart-before/after-800.jpg |
| hand-anchor | sq | 480, 800 | 480, 800, 1200 | hand-anchor-before/after-800.jpg |

Example (`shoulder-gecko`, before):

```html
<picture>
  <source type="image/avif" sizes="(max-width:560px) 92vw, (max-width:820px) 46vw, 32vw" srcset="/assets/img/laser/results-hd/shoulder-gecko-before-480.avif 480w, /assets/img/laser/results-hd/shoulder-gecko-before-800.avif 800w, /assets/img/laser/results-hd/shoulder-gecko-before-1200.avif 1200w, /assets/img/laser/results-hd/shoulder-gecko-before-1600.avif 1600w">
  <source type="image/webp" sizes="…same…" srcset="…same with .webp…">
  <img class="cmp-before" src="/assets/img/laser/results-hd/shoulder-gecko-before-800.jpg" width="1600" height="1600" loading="lazy" decoding="async" alt="…">
</picture>
```

## How each pair was framed

"Real pixels" is the size of the crop in the source photo. No file is more than 2.5 times its real pixels.

| id | before: real px → largest file | after: real px → largest file | alignment |
|---|---|---|---|
| shoulder-colour | 987 → 1600 | 1147 → 1600 | not alignable: the before is a close-up, the after shows the whole shoulder. Framing as before. |
| shoulder-script | 620 → 1200 | 559 → 1200 | aligned on 3 shared landmarks; after scaled 1.109x, rotated 0.91° |
| shoulder-gecko | 790 → 1600 | 915 → 1600 | aligned on 3 shared landmarks; after scaled 0.863x, rotated -10.82° |
| lower-back-butterfly | 1236 → 2560 | 1064 → 2560 | aligned on 3 shared landmarks; after scaled 1.162x, rotated 7.48° |
| back-fairy | 354 → 800 | 354 → 800 | both halves of one Instagram picture, full width of each half; framing as before. |
| forearm-kiwi | 600 → 1200 | 547 → 1200 | aligned on 2 shared landmarks; after scaled 1.097x, rotated 15.04° |
| ankle-stars | 1150 → 2560 | 1165 → 2560 | aligned on 2 shared landmarks; after scaled 0.988x, rotated 3.32° |
| hand-rose | 490 → 1200 | 490 → 1200 | both halves of one Instagram picture, full width of each half; knuckles brought closer. |
| belly-swirl | 415 → 800 | 421 → 800 | aligned on 2 shared landmarks; after scaled 0.986x, rotated -1.96° |
| shoulder-dragonfly | 560 → 1200 | 616 → 1200 | aligned on 3 shared landmarks; after scaled 0.909x, rotated 7.99° |
| arm-spiderweb | 414 → 800 | 433 → 800 | aligned on matched on the tattoo itself (8 points); after scaled 0.957x, rotated 4.07° |
| ribs-lettering | 804 → 1600 | 833 → 1600 | aligned on 2 shared landmarks; after scaled 0.965x, rotated -5.71°; after moved 46 source px up (5.7% of the frame) so it covers the frame |
| back-wolf | 600 → 800 | 420 → 800 | aligned on 4 shared landmarks; after scaled 1.43x, rotated 2.91° |
| wrist-heart | 500 → 1200 | 650 → 1200 | aligned on matched on the tattoo itself (12 points); after scaled 0.769x, rotated -3.13° |
| hand-anchor | 480 → 1200 | 620 → 1200 | side by side (the hand is turned about 105°); the anchor is the same size in both. |

Source-limited pairs (largest file 800 px): back-fairy, belly-swirl, arm-spiderweb, back-wolf. They look sharp up to roughly 350 to 420 CSS px wide; larger frames show them soft.
