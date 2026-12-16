import { DEFAULT_PRINT_SETTINGS } from './settings'
import type { PrintSettings } from './types'
import type { BookLanguage, BookSize, BookTemplate, BookType, TypographyStyle } from './template-types'

const toMm = (cm: number) => cm * 10
const toCm = (mm: number) => mm / 10

function toAlign(align: TypographyStyle['textAlign']): PrintSettings['body']['align'] {
  if (align === 'left') return 'start'
  if (align === 'right') return 'start'
  return 'justify'
}

export function templateToPrintSettings(template: BookTemplate): PrintSettings {
  const body = template.styles.body
  const h1 = template.styles.heading1
  const h2 = template.styles.heading2
  return {
    publisherTemplateId: template.isBuiltIn ? template.id : undefined,
    page: {
      widthMm: template.pageWidth,
      heightMm: template.pageHeight,
      marginTopMm: template.marginTop,
      marginBottomMm: template.marginBottom,
      marginInnerMm: template.marginInner,
      marginOuterMm: template.marginOuter,
      unit: 'mm',
    },
    body: {
      ...DEFAULT_PRINT_SETTINGS.body,
      fontFamily: body.fontFamily,
      fontSizePt: body.fontSize,
      lineHeight: body.lineHeight,
      letterSpacingEm: body.letterSpacingEm ?? 0,
      wordSpacingEm: body.wordSpacingEm ?? 0,
      autoKern: body.autoKern ?? true,
      ligatures: body.ligatures ?? true,
      firstLineIndentMm: toMm(body.firstLineIndent ?? 0),
      align: toAlign(body.textAlign),
      paragraphGapMm: 0,
    },
    headings: {
      ...DEFAULT_PRINT_SETTINGS.headings,
      fontFamily: h1?.fontFamily ?? body.fontFamily,
      chapterPt: h1?.fontSize ?? body.fontSize * 1.5,
      sectionPt: h2?.fontSize ?? body.fontSize * 1.2,
      weight: h1?.fontWeight === 'bold' ? 700 : 400,
      lineHeight: h1?.lineHeight ?? 1,
      align: h1?.textAlign === 'center' ? 'center' : 'start',
      spaceBeforeMm: h1?.marginBefore ?? 0,
    },
    header: {
      ...DEFAULT_PRINT_SETTINGS.header,
      enabled: true,
    },
    // The template's manual numbering rule concerns lists, not page numbers.
    numbering: { ...DEFAULT_PRINT_SETTINGS.numbering, format: 'plain' },
    paper: { ...DEFAULT_PRINT_SETTINGS.paper, tone: 'white', texture: false },
  }
}

export function printSettingsToTemplate(
  settings: PrintSettings,
  metadata: {
    name: string
    language: BookLanguage
    bookType: BookType
    bookSize: BookSize
    description?: string
  },
): BookTemplate {
  const base = DEFAULT_PRINT_SETTINGS
  const family = settings.body.fontFamily
  const align = settings.body.align === 'center' ? 'center' : settings.body.align === 'start' ? 'right' : 'justify-low'
  return {
    id: `custom-${globalThis.crypto?.randomUUID?.() ?? Date.now()}`,
    name: metadata.name,
    language: metadata.language,
    bookType: metadata.bookType,
    bookSize: metadata.bookSize,
    pageWidth: settings.page.widthMm,
    pageHeight: settings.page.heightMm,
    marginTop: settings.page.marginTopMm,
    marginBottom: settings.page.marginBottomMm,
    marginInner: settings.page.marginInnerMm,
    marginOuter: settings.page.marginOuterMm,
    headerFromTop: 20,
    footerFromBottom: 5,
    styles: {
      body: { fontFamily: family, fontSize: settings.body.fontSizePt, lineHeight: settings.body.lineHeight, letterSpacingEm: settings.body.letterSpacingEm, wordSpacingEm: settings.body.wordSpacingEm, autoKern: settings.body.autoKern, ligatures: settings.body.ligatures, textAlign: align, firstLineIndent: toCm(settings.body.firstLineIndentMm) },
      heading1: { fontFamily: settings.headings.fontFamily, fontSize: settings.headings.chapterPt, lineHeight: settings.headings.lineHeight, fontWeight: settings.headings.weight >= 700 ? 'bold' : 'normal', textAlign: settings.headings.align === 'center' ? 'center' : 'right', marginBefore: settings.headings.spaceBeforeMm },
      heading2: { fontFamily: settings.headings.fontFamily, fontSize: settings.headings.sectionPt, lineHeight: settings.headings.lineHeight, fontWeight: settings.headings.weight >= 700 ? 'bold' : 'normal', textAlign: 'right' },
      quran: { ...baseStyle(base.body.fontFamily, 12), fontFamily: '"KFGQPC Uthman Taha Naskh", "Arabic Typesetting", serif', fontWeight: 'bold' },
      footnoteEnglish: { ...baseStyle('"Times New Roman", serif', 9), hangingIndent: 0.35 },
    },
    rules: { forbidAutoNumbering: true, requireSectionBreaks: true, numberFormat: metadata.language, afterNumberPunctuation: '.', afterLetterPunctuation: ')' },
    description: metadata.description,
    isBuiltIn: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

function baseStyle(fontFamily: string, fontSize: number): TypographyStyle {
  return { fontFamily, fontSize, lineHeight: 1, textAlign: 'justify-low' }
}
