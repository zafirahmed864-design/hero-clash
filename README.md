# HERO CLASH (Standalone HTML5 / CSS3 / Vanilla JavaScript)

A standalone 2D superhero fighting game built with **pure HTML5, CSS3, Vanilla JavaScript (ES6+), and HTML5 Canvas** — no React, TypeScript, frameworks, build tools, or backend required to play.

## How to Launch
Simply double-click **`index.html`** to open it directly in any modern browser (Chrome, Edge, Firefox, Safari).

## Folder Structure
```text
index.html
css/
  style.css        # Responsive arcade UI, HUD, menus, creator, and mobile controls
js/
  audio.js         # Web Audio API sound effects & 123 BPM synthwave music
  controls.js      # Keyboard & multi-touch mobile pointer controls
  animations.js    # Canvas particle/weather VFX & articulated 2D hero renderer
  player.js        # Fighter physics/combat/combos & tactical AI opponent
  game.js          # Game data, localStorage saves, UI screens, Character Creator & loop
assets/
  characters/      # Volt & Shade portrait artwork
  backgrounds/     # 9 arena backdrops powering 11 unique fighting maps
  sounds/          # Audio engine note (all SFX/music synthesized via Web Audio API)
  effects/         # Effects note (all VFX rendered procedurally on Canvas)
```

## Controls
- **Move**: `A` / `D` or `Left` / `Right` Arrow
- **Jump**: `W`, `Up` Arrow, or `Space`
- **Block**: `S` or `Down` Arrow
- **Punch**: `J` (tap twice to chain combo!)
- **Kick**: `K` (chains into combo finisher!)
- **Special Attack**: `L` (when Energy reaches 100%)
- **Pause**: `ESC` or `P`
- **Mobile / Tablet**: On-screen multi-touch buttons appear automatically (or toggle via `Touch: Auto / On / Off`).

## Note on Online Multiplayer
Real-time 1v1 online multiplayer requires a live WebSocket backend server, so it is not included in this standalone offline browser build. All single-player features (Campaign, Boss Fight, Best of 3, Character Creator, 11 Arenas, Skins, Daily Challenges, Difficulty modes, Audio, and localStorage saves) work completely offline.
