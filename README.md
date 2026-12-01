# Letters

**Maak een lettertype van je eigen handschrift.** Teken je letters met je vinger of pen op je telefoon of tablet (of met de muis), probeer het resultaat meteen uit en download een echt lettertype (TTF of OTF) dat werkt in Word, Pages, Canva en bijna elke andere app.

*Make a font from your own handwriting, right in the browser. Draw on phone or tablet, preview live, export TTF/OTF.*

**Demo:** [elbertvink.github.io/Letters](https://elbertvink.github.io/Letters/)

- Werkt volledig in de browser: geen account, geen server, je tekeningen blijven op je eigen apparaat.
- Mobiel en tablet eerst, met drukgevoeligheid voor Apple Pencil en andere pennen, en palm rejection.
- Installeerbaar als app (PWA) en offline te gebruiken.
- Volledig open source (AGPL-3.0-or-later). De lettertypes die je maakt zijn van jou.

## Zo werkt het

1. **Letters**: overzicht van alle tekens en hoeveel je al getekend hebt.
2. **Tekenen**: één groot tekenvak per letter met hulplijnen (hoofdletterhoogte, x-hoogte, basislijn).
3. **Liever op papier?** Download op de Letters-pagina een PDF-sjabloon, schrijf elke letter met een zwarte stift in zijn vak en kies een foto van elk blad. Letters zoekt de vier zwarte hoekblokjes, trekt het blad recht, leest het bladnummer uit de blokjes onderaan en zet de inkt per vak om in vloeiende contouren. Ook dat gebeurt helemaal in de browser.
4. **Testen**: typ een zin in je eigen lettertype en download TTF of OTF. Bewaar je project als bestand om later verder te gaan.

## Ontwikkelen

Vereist Node.js 20 of nieuwer.

```sh
npm install
npm run dev      # ontwikkelserver, ook bereikbaar vanaf je telefoon in hetzelfde netwerk
npm test         # tests voor het maken van lettertypes
npm run build    # productie-build in dist/
```

## Techniek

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

## Publiceren

`.github/workflows/pages.yml` bouwt en publiceert de app op GitHub Pages bij elke push naar `main`. Zet daarvoor in de repo-instellingen bij **Pages** de bron op **GitHub Actions**.

## Plannen

- Meerdere versies per letter, afwisselend gebruikt voor een natuurlijker handschrift
- Accenten automatisch samenstellen (é = e + ´)
- Automatische spatiëring en kerning
- Engelse vertaling van de interface

## Licentie

[GNU AGPL-3.0-or-later](LICENSE). Lettertypes die je met Letters maakt zijn van jou; daar geldt deze licentie niet voor.
