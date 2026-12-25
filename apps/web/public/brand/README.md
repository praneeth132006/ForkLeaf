# ForkLeaf brand assets

The mark is a git fork whose branches terminate in leaves, over the root commit.

## Files

| File                           | Use                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `forkleaf-mark.svg`            | The mark alone, leaf green (`#3ecf8e`). For dark backgrounds.                                                 |
| `forkleaf-mark-light-bg.svg`   | The mark in forest green (`#16794c`). For white or light backgrounds.                                         |
| `forkleaf-mark-black.svg`      | Single-colour ink black. For print, stamps, and anywhere colour is unavailable.                               |
| `forkleaf-mark-white.svg`      | Single-colour white. For photos and coloured backgrounds.                                                     |
| `forkleaf-logo.svg`            | Mark plus wordmark, for dark backgrounds.                                                                     |
| `forkleaf-logo-light-bg.svg`   | Mark plus wordmark, for light backgrounds.                                                                    |
| `forkleaf-icon-1024.png`       | App icon: green mark on an ink-black rounded tile. Use this for app stores, social avatars, GitHub org icons. |
| `forkleaf-icon-512.png`        | Same, 512×512.                                                                                                |
| `forkleaf-icon-180.png`        | Same, 180×180. Also served as the Apple touch icon.                                                           |
| `forkleaf-icon-light-1024.png` | Forest-green mark on a white tile, for light-only contexts.                                                   |

The favicon is `apps/web/src/app/icon.svg`, which Next.js picks up automatically;
`apps/web/src/app/apple-icon.png` is the touch icon. Both are copies of the files
above — regenerate them together so the tab icon never drifts from the brand.

The desktop app's `apps/desktop/build/icon.png` is a copy of
`forkleaf-icon-1024.png`. Outside the rounded tile, the 1024 and 512 icons are
transparent: Windows and Linux draw the file as it is, so white corners would
show. The 180 icon is a full square with no transparency, because iOS rounds the
corners itself and fills any gaps.

## Colours

| Token        | Value     | Use                        |
| ------------ | --------- | -------------------------- |
| Leaf green   | `#3ecf8e` | The mark, on dark          |
| Forest green | `#16794c` | The mark, on light         |
| Ink black    | `#0a0c0a` | Behind the mark            |
| Deep slate   | `#2c4470` | The app's accent, on light |
| Slate        | `#8a9bb8` | The app's accent, on dark  |
| Mist         | `#f4f8f8` | The app's light canvas     |
| True black   | `#000000` | The app's dark canvas      |

## Type

Hanken Grotesk for interface, body and display headings,
JetBrains Mono for code. Both are on Google Fonts.

## Clear space and minimum size

Leave clear space around the mark equal to the height of one leaf. Do not render
the mark below 16px — below that the leaves close up and it reads as a blob. Use
the solid icon tile instead at small sizes.

## Do not

Recolour the mark outside the palette above, add a gradient or a drop shadow to
it, rotate it, stretch it, or set the wordmark in a face other than Hanken
Grotesk.
