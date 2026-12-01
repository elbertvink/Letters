// Dutch / English interface text. The choice is remembered in this browser; the first visit follows
// the browser language (Dutch for nl-*, English otherwise).
const KEY = 'letters.lang';

const TEXT = {
  nl: {
    home: 'Letters, naar het overzicht',
    source: 'Broncode',
    mainMenu: 'Hoofdmenu',
    tabLetters: 'Letters',
    tabDraw: 'Tekenen',
    tabTest: 'Testen',
    switchLang: 'Switch to English',

    title: 'Jouw handschrift als lettertype',
    progress: 'Voortgang',
    drawnOf: '{done} van {total} getekend',
    drawChar: 'Teken {char}',
    upper: 'Hoofdletters',
    lower: 'Kleine letters',
    digits: 'Cijfers',
    punct: 'Leestekens',
    accents: 'Met accent',

    prevLetter: 'Vorige letter',
    nextLetter: 'Volgende letter',
    canvasFor: 'Tekenvak voor {char}',
    capHeight: 'hoofdletter',
    xHeight: 'x-hoogte',
    baseline: 'basislijn',
    showGuide: 'Voorbeeldletter tonen',
    undo: 'Ongedaan maken',
    clearLetter: 'Letter wissen',
    penSize: 'Pendikte',
    taper: 'Dun-dik',
    taperHint: 'Lijnen dun naar dik op basis van snelheid',
    on: 'aan',
    off: 'uit',
    straighten: 'Rechttrekken',
    clearTitle: '{char} helemaal wissen?',
    clearBody: 'Alle lijnen van deze letter verdwijnen. Dit kun je niet ongedaan maken.',
    cancel: 'Annuleren',
    clear: 'Wissen',

    sampleLabel: 'Voorbeeldtekst',
    sample: 'Jouw eigen letters op digitaal papier',
    sampleEmpty: 'Schrijf hier je eigen tekst',
    variants: 'Varianten',
    downloadFont: 'Download font',
    includes: 'Inclusief Light, Regular en Bold, elk als TTF én OTF, plus een variabel font.',
    lightThickness: 'Dikte van Light',
    boldThickness: 'Dikte van Bold',
    svgLink: 'Download als SVG',
    fontName: 'Naam van je lettertype',
    busy: 'Bezig…',
    previewFailed: 'Het voorbeeld kon niet worden gemaakt: ',
    exportFailed: 'Exporteren is mislukt: ',
    svgFailed: 'De SVG kon niet worden gemaakt: ',
    svgFile: 'tekst',
    typeScale: 'Lettergroottes',
    yourText: 'Jouw tekst',
    missing: 'Nog {missing} van {total} tekens te tekenen',
    allDrawn: 'Alle {total} tekens getekend',

    project: 'Project',
    saveProject: 'Bewaar project',
    openProject: 'Open project',
    startOver: 'Opnieuw beginnen',
    projectHint: 'Een projectbestand bewaart je tekeningen, zodat je later of op een ander apparaat verder kunt.',
    opened: 'Project geopend.',
    openFailed: 'Dit bestand kon niet worden geopend: ',
    startOverAsk: 'Alle getekende letters wissen en opnieuw beginnen?',
    startedOver: 'Je begint met een leeg project.',
    invalidProject: 'Geen geldig projectbestand',

    paperTitle: 'Liever op papier?',
    paperIntro: 'Print het sjabloon, schrijf elke letter met een zwarte stift in zijn vak en maak van elk blad een foto. De foto wordt op je eigen apparaat gelezen; er gaat niets naar een server.',
    paperPdf: 'Download sjabloon (PDF)',
    paperPhoto: 'Foto’s kiezen',
    paperReading: 'Foto {n} van {total} lezen…',
    paperFound: 'Blad {page} van {pages}: {count} letters gevonden',
    paperNoMarkers: 'Geen sjabloon gevonden. Zorg dat alle vier de zwarte hoekblokjes op de foto staan.',
    paperNoCode: 'Het blad is gevonden, maar het bladnummer onderaan niet. Probeer een scherpere foto.',
    paperLoadFailed: 'Deze foto kon niet worden geopend: ',
    paperPick: 'Tik een letter aan om hem over te slaan. Een stip betekent dat hij je getekende letter vervangt.',
    paperReplaces: 'vervangt je getekende letter',
    paperSkip: '{char} overslaan',
    paperAdd: 'Zet {n} letters in je lettertype',
    paperAdded: '{n} letters toegevoegd. In Tekenen kun je ze nog bijwerken.',
    paperNone: 'Geen letters gevonden op deze foto’s.',
    paperFile: 'letters-sjabloon',
    sheetTitle: 'Letters · jouw handschrift',
    sheetPage: 'Blad {page} van {total}',
    sheetHowto: 'Schrijf elke letter met een zwarte stift of dikke pen in zijn vak, op de doorgetrokken basislijn.',
    sheetHowto2: 'Laat de zwarte blokjes vrij. Maak daarna van elk blad een foto, recht van boven en goed belicht.',
  },
  en: {
    home: 'Letters, back to the overview',
    source: 'Source code',
    mainMenu: 'Main menu',
    tabLetters: 'Letters',
    tabDraw: 'Draw',
    tabTest: 'Try out',
    switchLang: 'Wissel naar Nederlands',

    title: 'Your handwriting as a font',
    progress: 'Progress',
    drawnOf: '{done} of {total} drawn',
    drawChar: 'Draw {char}',
    upper: 'Capitals',
    lower: 'Lowercase',
    digits: 'Numbers',
    punct: 'Punctuation',
    accents: 'Accented',

    prevLetter: 'Previous letter',
    nextLetter: 'Next letter',
    canvasFor: 'Drawing area for {char}',
    capHeight: 'cap height',
    xHeight: 'x-height',
    baseline: 'baseline',
    showGuide: 'Show example letter',
    undo: 'Undo',
    clearLetter: 'Clear letter',
    penSize: 'Pen size',
    taper: 'Thin-thick',
    taperHint: 'Lines go thin to thick with drawing speed',
    on: 'on',
    off: 'off',
    straighten: 'Straighten',
    clearTitle: 'Clear {char} completely?',
    clearBody: 'All lines of this letter will be removed. This cannot be undone.',
    cancel: 'Cancel',
    clear: 'Clear',

    sampleLabel: 'Sample text',
    sample: 'Your own letters on digital paper',
    sampleEmpty: 'Write your own text here',
    variants: 'Variants',
    downloadFont: 'Download font',
    includes: 'Includes Light, Regular and Bold, each as TTF and OTF, plus a variable font.',
    lightThickness: 'Light thickness',
    boldThickness: 'Bold thickness',
    svgLink: 'Download as SVG',
    fontName: 'Name of your font',
    busy: 'Working…',
    previewFailed: 'The preview could not be made: ',
    exportFailed: 'Export failed: ',
    svgFailed: 'The SVG could not be made: ',
    svgFile: 'text',
    typeScale: 'Type sizes',
    yourText: 'Your text',
    missing: '{missing} of {total} characters still to draw',
    allDrawn: 'All {total} characters drawn',

    project: 'Project',
    saveProject: 'Save project',
    openProject: 'Open project',
    startOver: 'Start over',
    projectHint: 'A project file keeps your drawings, so you can continue later or on another device.',
    opened: 'Project opened.',
    openFailed: 'This file could not be opened: ',
    startOverAsk: 'Clear all drawn letters and start over?',
    startedOver: 'You are starting with an empty project.',
    invalidProject: 'Not a valid project file',

    paperTitle: 'Rather use paper?',
    paperIntro: 'Print the template, write each letter in its box with a black marker and take a photo of every page. The photo is read on your own device; nothing goes to a server.',
    paperPdf: 'Download template (PDF)',
    paperPhoto: 'Choose photos',
    paperReading: 'Reading photo {n} of {total}…',
    paperFound: 'Page {page} of {pages}: {count} letters found',
    paperNoMarkers: 'No template found. Make sure all four black corner blocks are in the photo.',
    paperNoCode: 'The page was found, but not its page number at the bottom. Try a sharper photo.',
    paperLoadFailed: 'This photo could not be opened: ',
    paperPick: 'Tap a letter to skip it. A dot means it replaces a letter you drew.',
    paperReplaces: 'replaces the letter you drew',
    paperSkip: 'Skip {char}',
    paperAdd: 'Put {n} letters in your font',
    paperAdded: '{n} letters added. You can still touch them up in Draw.',
    paperNone: 'No letters found in these photos.',
    paperFile: 'letters-template',
    sheetTitle: 'Letters · your handwriting',
    sheetPage: 'Page {page} of {total}',
    sheetHowto: 'Write each letter in its box with a black marker or thick pen, on the solid baseline.',
    sheetHowto2: 'Keep the black blocks clear. Then take a photo of each page, straight from above and in good light.',
  },
};

function initial() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'nl' || saved === 'en') return saved;
  } catch {
    /* storage blocked: fall back to the browser language */
  }
  const nav = (typeof navigator !== 'undefined' && (navigator.language || '')) || '';
  return nav.toLowerCase().startsWith('nl') ? 'nl' : 'en';
}

export const i18n = $state({ lang: initial() });

if (typeof document !== 'undefined') document.documentElement.lang = i18n.lang;

export function setLang(lang) {
  i18n.lang = lang;
  document.documentElement.lang = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* storage blocked: the choice lasts for this visit */
  }
}

/** Look up an interface text in the current language, filling in {placeholders}. */
export function t(key, vars) {
  const s = TEXT[i18n.lang][key] ?? TEXT.nl[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k])) : s;
}

/** All sample sentences, so a sentence the user didn't change can follow a language switch. */
export const SAMPLES = [TEXT.nl.sample, TEXT.en.sample];
