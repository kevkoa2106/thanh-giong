# Thánh Gióng

A short third-person browser game based on the Vietnamese legend of Thánh Gióng, in a 2.5D pixel-art style.

**Play it:** https://kevkoa2106.github.io/thanh-giong/

You start as the old woman in Phù Đổng village and find the giant footprint in the paddy. Then you play as her baby: when the King's envoy comes through the village gate, you choose what the boy says. The village feeds him until he is a giant. You ride the iron horse into battle against invaders who fight back, take up bamboo when the iron staff breaks, and ride up Sóc Sơn mountain, finding the breaks in its cliffs, to lay down your armour.

## Controls

| Key | Action |
|---|---|
| WASD | Move |
| Mouse (click to capture) | Look |
| Shift | Run |
| E / click | Talk, continue |
| Space / J / click | Swing (in battle) |
| F | Breathe fire (in battle) |
| W / S, 1–3, Enter | Pick a line in a dialogue choice |
| P | Settings (graphics, controls, music, ambience and sound effects) |
| Enter | Skip a cutscene |
| ` (backtick) | Debug: jump to any part of the game |

Made for a desktop browser with WebGL 2 and a keyboard and mouse; tested in Chromium.

## Debug links

Open the game with `?debug` to get the jump list straight away, or with `?part=<name>` to start at one part (click or press a key to begin), for example https://kevkoa2106.github.io/thanh-giong/?part=battle.

| `?part=` | Part |
|---|---|
| `village` | Stage 1: the village |
| `footprint` | Cutscene: the footprint |
| `baby` | Stage 2: the baby |
| `envoy` | The envoy at night |
| `mother` | The mother asks the village |
| `feeding` | Cutscene: the feeding, the iron horse |
| `ride` | Ride out from the village |
| `battle` | Battle: the iron staff |
| `staff-breaks` | Cutscene: the staff breaks |
| `bamboo` | Battle: the bamboo |
| `home` | The village welcomes him home |
| `climb` | Sóc Sơn: the climb |
| `summit` | Sóc Sơn: the summit |
| `statue` | Secret: the statue behind the mountain |
| `ending` | Ending |
| `temple` | The temple |

## Run it locally

Browsers won't load the game's modules from a `file://` page, so serve the folder:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## License

The game's code is under the [MIT License](LICENSE). Third-party parts keep their own licences, listed below.

## Credits

Built with [three.js](https://threejs.org) and helpers from [Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar) (both MIT). The font is Cormorant Garamond (SIL OFL 1.1). The game uses “Ripples”, “Eastern Thought”, “Five Armies” and “Overheat” by [Kevin MacLeod](https://incompetech.com/), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The recordings were edited, normalized, faded and encoded for the game in MP3 and AAC formats. Ambience and effects were synthesized in code. See [CREDITS](CREDITS) and [licenses/](licenses).

The secret fighter's model is “Dragon Ball Z Budokai Tenkaichi 3 - Goku (End)” by [ChaoAmon](https://sketchfab.com/2-Ban), [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/), from [Sketchfab](https://sketchfab.com/3d-models/dragon-ball-z-budokai-tenkaichi-3-goku-end-a235374abe2240dba10973b1884fb08f); it is posed in code (`fighter.js`). Goku and Dragon Ball belong to their owners; this is a fan easter egg.
