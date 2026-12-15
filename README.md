# Thánh Gióng — playable prologue

A short third-person browser game based on the Vietnamese legend of Thánh Gióng, in a 2.5D pixel-art style.

**Play it:** https://kevkoa2106.github.io/thanh-giong/

You start as the old woman in Phù Đổng village, find the giant footprint in the paddy, and then play as her baby. When the King's envoy comes through the village gate, you choose what the boy says. It ends as the village gathers to feed him.

## Controls

| Key | Action |
|---|---|
| WASD | Move |
| Mouse (click to capture) | Look |
| Shift | Run |
| E / click | Talk, continue |
| W / S, 1–3, Enter | Pick a line in a dialogue choice |
| P | Settings (render distance, anti-aliasing) |
| Enter | Skip a cutscene |

Made for a desktop browser with WebGL 2 and a keyboard and mouse; tested in Chromium.

## Run it locally

Browsers won't load the game's modules from a `file://` page, so serve the folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Credits

Built with [three.js](https://threejs.org) and helpers from [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) (both MIT). The font is Cormorant Garamond (SIL OFL 1.1). All music and sound were synthesized in code. See [CREDITS](CREDITS) and [licenses/](licenses).
