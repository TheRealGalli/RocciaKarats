<p align="center">
  <img src=".github/header.svg" alt="RocciaKarats: jewels made one piece at a time, by Roccia Industries" width="100%">
</p>

<h3 align="center">💎 One stone. One shape. One piece.</h3>

<p align="center">
  <a href="https://rocciakarats.com"><img src="https://img.shields.io/badge/rocciakarats.com-FFD23F?style=for-the-badge&logo=googlechrome&logoColor=black" alt="rocciakarats.com"></a>
  <a href="https://github.com/TheRealGalli"><img src="https://img.shields.io/badge/part%20of-Roccia%20Industries-111111?style=for-the-badge&logo=github&logoColor=white" alt="Part of Roccia Industries"></a>
</p>

---

**RocciaKarats** is the jewellery house of Roccia Industries. The King makes jewels **on request, one at a time**.
Not a collection, not a series: your piece, and nobody else's.

> *Pietre trovate alla fonte. Forme disegnate in 3D. Un pezzo alla volta.*

### 🪨 The stones

Found at the source. Mostly **fancy colour diamonds** (yellow, pink, blue, green, orange, from Fancy Light to
Fancy Vivid), but also emeralds and spinels, in every cut: round brilliant, emerald, pear, marquise, cushion, oval,
heart, Asscher, princess, radiant.

The important stones come with a **GIA** report, made on the loose stone before it's set: colour, origin of the
colour, carat weight, clarity. The report number can be laser-inscribed on the girdle.

### 📐 The shape

Every setting is **drawn in 3D**: geometries too complex to make by hand, produced **one piece at a time, with no
moulds**. Yellow gold, white gold, rose gold or platinum.

### 🔮 The site

No photos, no prices, no cart. The stones and shapes are drawn in code, faceted solids rotated in 3D and rendered
in ASCII characters and fine lines, catching light as you scroll. One invitation at the end: **ask for your piece**.

### 🗡️ Why "Roccia"

Roccia means *rock*. The sword in the stone is the family mark, and a stone is where every jewel starts. Built to
last, literally.

### 🏰 The Roccia family

[RocciaMusic](https://github.com/TheRealGalli/RocciaMusic) ·
[RocciaGames](https://github.com/TheRealGalli/RocciaGames) ·
[RocciaCards](https://github.com/TheRealGalli/RocciaCards) ·
**RocciaKarats** ·
[RocciaElixir](https://github.com/TheRealGalli/RocciaElixir) ·
[RocciaTech](https://github.com/TheRealGalli/RocciaTech) ·
[Roccia Music MCP](https://github.com/TheRealGalli/rocciamusic-mcp)

<details>
<summary><b>For developers</b></summary>

#### How the repo is built

- The **root** is the built site (`index.html`, `privacy.html`, `termini.html`, `assets/`, `img/`, `fonts/`):
  GitHub Pages publishes it from the `main` branch, with the custom domain in `CNAME`.
- `sorgente/` is the source project: a single-page site in Vite + React 19 + TypeScript, with GSAP and three.js.
  Each section lives in `sorgente/src/sezioni/` (component + CSS); the scroll helpers are in `sorgente/src/roccia.ts`
  and the ASCII renderer in `sorgente/src/Ascii.tsx`.
- No images of jewels: everything is drawn in code (2D canvas, SVG, CSS).

#### Edit and publish

```bash
cd sorgente && npm install && npm run dev
```

```bash
./pubblica.sh
```

`pubblica.sh` builds from `sorgente/` and copies `index.html`, the legal pages, `assets/`, `img/` and `fonts/` into the
root (`CNAME` is left alone). Then commit and push.

</details>

<p align="center"><sub>💎 found at the source, made to last 🪨</sub></p>
