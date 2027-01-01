# Letters

**English** · [Nederlands](#nederlands)

**Demo:** [birdseye.studio/tools/letters](https://birdseye.studio/tools/letters/)

<p align="center">
  <img src="screenshot.png" width="70%" alt="Letters – een handgeschreven hoofdletter A op het tekenscherm">
  <img src="screenshot-iphone.png" width="26%" alt="Letters als schermvullende PWA op een iPhone 16 Pro met een handgeschreven kleine a">
</p>

## English

**Make a font from your own handwriting.** Draw your letters with your finger or a pen on your phone or tablet (or with the mouse), try the result right away, and download a real font (TTF or OTF) that works in Word, Pages, Canva and almost any other app.

- Runs entirely in the browser: no account, no server, your drawings stay on your own device.
- Built for phones and tablets first, with pressure sensitivity for Apple Pencil and other styluses, and palm rejection.
- Installable as an app (PWA) and usable offline.
- Fully open source (AGPL-3.0-or-later). The fonts you make are yours.

The app's interface is currently in English and Dutch.

### How it works

1. **Letters**: an overview of all characters and how many you have drawn so far.
2. **Draw**: one large drawing area per letter, with guide lines (cap height, x-height, baseline).
3. **Prefer paper?** On the Letters page, download a PDF template, write each letter in its box with a black marker, and pick a photo of each sheet. Letters finds the four black corner marks, straightens the sheet, reads the sheet number from the marks at the bottom, and turns the ink in each box into smooth outlines. This also happens entirely in the browser.
4. **Test**: type a sentence in your own font and download TTF or OTF. Save your project as a file to continue later.

### Development

Requires Node.js 20 or newer.

```sh
npm install
npm run dev      # dev server, also reachable from your phone on the same network
npm test         # font-building tests
npm run build    # production build in dist/
```

### Tech

| Part | Library | License |
| --- | --- | --- |
| UI | [Svelte 5](https://svelte.dev) + [Vite](https://vite.dev) | MIT |
| Smooth pen strokes | [perfect-freehand](https://github.com/steveruizok/perfect-freehand) | MIT |
| Merging strokes | [polygon-clipping](https://github.com/mfogel/polygon-clipping) | MIT |
| Building OTF | [opentype.js](https://github.com/opentypejs/opentype.js) | MIT |
| Building TTF | [fonteditor-core](https://github.com/kekee000/fonteditor-core) | MIT |
| PDF template and photo reading | own code (`src/lib/sheet.js`, `src/lib/scan.js`) | AGPL |
| Offline / installable | [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) | MIT |

The whole path from pen stroke to font happens in the browser: each stroke becomes an outline (`src/lib/font.js`), all outlines get the same winding direction so overlapping strokes don't erase each other, and the result becomes an OpenType font with 1000 units per em.

### Deployment

`.github/workflows/pages.yml` builds and publishes the app to GitHub Pages on every push to `main`. To enable this, set the source under **Pages** in the repo settings to **GitHub Actions**.

### License

[GNU AGPL-3.0-or-later](LICENSE). Fonts you make with Letters are yours; this license does not apply to them.

---

## Nederlands

**Maak een lettertype van je eigen handschrift.** Teken je letters met je vinger of pen op je telefoon of tablet (of met de muis), probeer het resultaat meteen uit en download een echt lettertype (TTF of OTF) dat werkt in Word, Pages, Canva en bijna elke andere app.

- Werkt volledig in de browser: geen account, geen server, je tekeningen blijven op je eigen apparaat.
- Mobiel en tablet eerst, met drukgevoeligheid voor Apple Pencil en andere pennen, en palm rejection.
- Installeerbaar als app (PWA) en offline te gebruiken.
- Volledig open source (AGPL-3.0-or-later). De lettertypes die je maakt zijn van jou.

### Zo werkt het

1. **Letters**: overzicht van alle tekens en hoeveel je al getekend hebt.
2. **Tekenen**: één groot tekenvak per letter met hulplijnen (hoofdletterhoogte, x-hoogte, basislijn).
3. **Liever op papier?** Download op de Letters-pagina een PDF-sjabloon, schrijf elke letter met een zwarte stift in zijn vak en kies een foto van elk blad. Letters zoekt de vier zwarte hoekblokjes, trekt het blad recht, leest het bladnummer uit de blokjes onderaan en zet de inkt per vak om in vloeiende contouren. Ook dat gebeurt helemaal in de browser.
4. **Testen**: typ een zin in je eigen lettertype en download TTF of OTF. Bewaar je project als bestand om later verder te gaan.

### Ontwikkelen

Vereist Node.js 20 of nieuwer.

```sh
npm install
npm run dev      # ontwikkelserver, ook bereikbaar vanaf je telefoon in hetzelfde netwerk
npm test         # tests voor het maken van lettertypes
npm run build    # productie-build in dist/
```

### Techniek

| Onderdeel | Bibliotheek | Licentie |
| --- | --- | --- |
| UI | [Svelte 5](https://svelte.dev) + [Vite](https://vite.dev) | MIT |
| Vloeiende penstreken | [perfect-freehand](https://github.com/steveruizok/perfect-freehand) | MIT |
| Streken samenvoegen | [polygon-clipping](https://github.com/mfogel/polygon-clipping) | MIT |
| OTF maken | [opentype.js](https://github.com/opentypejs/opentype.js) | MIT |
| TTF maken | [fonteditor-core](https://github.com/kekee000/fonteditor-core) | MIT |
| PDF-sjabloon en foto lezen | eigen code (`src/lib/sheet.js`, `src/lib/scan.js`) | AGPL |
| Offline / installeerbaar | [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) | MIT |

De hele weg van penstreek naar lettertype gebeurt in de browser: elke streek wordt een contour (`src/lib/font.js`), alle contouren krijgen dezelfde draairichting zodat overlappende streken elkaar niet uitgummen, en daarna wordt het een OpenType-lettertype met 1000 eenheden per em.

### Publiceren

`.github/workflows/pages.yml` bouwt en publiceert de app op GitHub Pages bij elke push naar `main`. Zet daarvoor in de repo-instellingen bij **Pages** de bron op **GitHub Actions**.

### Licentie

[GNU AGPL-3.0-or-later](LICENSE). Lettertypes die je met Letters maakt zijn van jou; daar geldt deze licentie niet voor.
