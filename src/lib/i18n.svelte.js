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
    downloadFont: 'Download {name}',
    includes: 'Inclusief alles: Light, Regular en Bold, elk als TTF én OTF, plus een variabel font waarin je het gewicht traploos kiest. Alles in één zip.',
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

    credits: 'Foto van het kaartje:',
    via: 'via Pexels',
    license: 'Pexels-licentie',
    otherImages: 'Overige beelden: project Letters.',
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
    downloadFont: 'Download {name}',
    includes: 'Everything included: Light, Regular and Bold, each as TTF and OTF, plus a variable font with any weight in between. All in one zip.',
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

    credits: 'Photo of the small card:',
    via: 'via Pexels',
    license: 'Pexels license',
    otherImages: 'Other images: project Letters.',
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
