# Tulip Bouquet

Static generative 3D ASCII Tulip Bouquet with a live Python code stream, background music toggle, and a wax-sealed Arabic poetry letter synchronized word-by-word to the spoken recitation.

## Structure

- `index.html` — Main page with `noindex` metadata, top speaker toggle, wax-sealed envelope, and parchment letter
- `style.css` — Dark 9:16 portrait stage, 3D envelope/letter animations, and Arabic typography
- `bouquet.js` — Client-side 3D ASCII Tulip Bouquet engine (ported from `tulip_bouquet.py`)
- `code-hud.js` — Live character-by-character Python code typing panel
- `audio.js` — Background music and poetry audio coordinator with smooth fades
- `letter.js` — Envelope lifecycle and word-by-word timestamped poetry synchronization
- `assets/music.mp3` — Background tulip music track
- `assets/poem_voice.mp3` — Trimmed spoken poetry audio track
- `robots.txt` & `.nojekyll` — Search-engine exclusion and static GitHub Pages compatibility
