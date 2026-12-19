# Penknife brand

![Penknife brand board](brand-board.png)

**The idea:** A penknife with its blade swung open: small tools that open up your help desk.

## Files

All in [`assets/brand`](../assets/brand).

| File | Use it for |
| --- | --- |
| `penknife-logo.svg` | The main logo on light backgrounds. |
| `penknife-logo-on-dark.svg` | The logo on dark backgrounds. |
| `penknife-logo-transparent.png` | The main logo where SVG isn't accepted. |
| `penknife-logo-on-bg.svg` / `.png` | The logo on its own background colour, for social posts and previews. |
| `penknife-wordmark.svg`, `penknife-wordmark-on-dark.svg` | The name alone, where the symbol already appears nearby. |
| `penknife-symbol.svg`, `penknife-symbol-on-dark.svg` | The symbol alone: avatars, favicons, small spaces. |
| `penknife-app-icon.svg`, `penknife-app-icon-1024.png` | App and home screen icons. |

## Colour

| Name | Hex | Use |
| --- | --- | --- |
| Mist | `#F7F5FF` | The main background. |
| Paper | `#FFFFFF` | Cards. |
| Ink | `#1D1440` | Text and the handle of the knife. |
| Body | `#4F4770` | Longer text. |
| Violet | `#5A35F0` | The accent: buttons, links and the blade. |
| Lilac | `#ECE6FF` | Soft fills and highlights. |
| Green | `#137A4B` | Done and safe. |
| Red | `#C42B4B` | Errors. |

Ink on Mist has a contrast of 15.9 to 1 and Violet on Mist 6.1 to 1, so both work for text. Buttons are Violet with white text (6.5 to 1).

## Type

- **Logo:** the wordmark is drawn as outlines in the SVG files. Use the files instead of retyping it.
- **Everything you read:** Plus Jakarta Sans.
- **Ticket numbers:** JetBrains Mono.

All are free under the SIL Open Font Licence and ship in [`src/zendesk/assets/fonts`](../src/zendesk/assets/fonts).

## Logo rules

- Leave clear space around the logo at least half the symbol's height on every side.
- Smallest size: 96 pixels wide for the full logo, 20 pixels for the symbol.
- Use the main files on light backgrounds and the `-on-dark` files on dark ones. Don't put the logo on busy photos.
- Don't stretch, rotate, recolour, add shadows or outlines, or rearrange the symbol and the name.

## Voice

Quick and plain, like a good support lead on a busy day. Say how sure it is and what will happen: "Same customer, same topic. Merge #4819 into this ticket?" No jokes in the way of the work.

## Using the name and logo

The code is released under the MIT licence, but the Penknife name and logo identify this project. You're welcome to use them to point to Penknife, for example in an article, a tutorial or a link to this repository. Please don't use them as the name or logo of your own product, a fork you publish, or a hosted service, and don't suggest that Penknife or Aman Dudeja endorses something it doesn't. If you publish your own version, give it its own name.
