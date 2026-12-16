import type { BookTemplate, BookLanguage, BookType } from './template-types'

const persianStack = 'IRLotus, "w_Lotus", "B Lotus", Tahoma, sans-serif'
const arabicStack = 'Taher, "Arabic Typesetting", Tahoma, sans-serif'
const quranStack = '"KFGQPC Uthman Taha Naskh", "Arabic Typesetting", serif'
const englishStack = '"Times New Roman", serif'

function makeTemplate(language: 'persian' | 'arabic', bookSize: 'raqi' | 'vaziri'): BookTemplate {
  const isRaqi = bookSize === 'raqi'
  const isArabic = language === 'arabic'
  const primary = isArabic ? arabicStack : persianStack
  const size = (raqi: number, vaziri: number) => (isRaqi ? raqi : vaziri)
  const style = (
    fontFamily: string,
    fontSize: number,
    textAlign: 'right' | 'center' | 'justify-low' = 'justify-low',
    extras: Pick<NonNullable<BookTemplate['styles']['body']>, 'fontWeight' | 'firstLineIndent' | 'marginBefore' | 'marginRight' | 'hangingIndent'> = {},
  ) => ({ fontFamily, fontSize, lineHeight: 1, textAlign, ...extras })

  const bookType: BookType = isRaqi ? 'research' : 'educational'
  const label = isArabic ? 'عربي' : 'فارسی'
  const cut = isRaqi ? 'رقعی' : 'وزیری'
  const id = `${language}-${bookSize}-${bookType}`
  const styles: BookTemplate['styles'] = {
    body: style(primary, size(13, 14), 'justify-low', { firstLineIndent: 0.6 }),
    quran: style(quranStack, size(11, 12), 'justify-low', { fontWeight: 'bold' }),
    cliche: style(arabicStack, size(11, 12)),
    quotation: style(primary, size(12, 13), 'justify-low', { marginRight: 1.5 }),
    footnote: style(primary, 11, 'justify-low', { hangingIndent: 0.35 }),
    footnoteEnglish: style(englishStack, 9, 'justify-low', { hangingIndent: 0.35 }),
    sectionNumber: style(primary, size(26, 28), 'center', { marginBefore: 180 }),
    sectionTitle: style(primary, size(20, 22), 'center'),
    chapterNumber: style(primary, size(24, 25), 'center', { marginBefore: 100 }),
    heading1: style(primary, size(16, 17), 'center', { fontWeight: 'bold' }),
    heading2: style(primary, size(14, 15), 'right', { fontWeight: 'bold', firstLineIndent: 0 }),
    heading3: style(primary, size(13, 14), 'right', { fontWeight: 'bold', firstLineIndent: 0 }),
    references: style(primary, size(12, 13)),
  }
  if (!isArabic) styles.arabicText = style(arabicStack, size(13, 14))

  return {
    id,
    name: isArabic ? `كتاب ${bookType === 'research' ? 'بحثي' : 'تعليمي'} ${cut}` : `کتاب ${bookType === 'research' ? 'پژوهشی' : 'آموزشی'} فارسی (${cut})`,
    language,
    bookType,
    bookSize,
    pageWidth: isRaqi ? 150 : 175,
    pageHeight: isRaqi ? 225 : 245,
    marginTop: isRaqi ? 30 : 35,
    marginBottom: isRaqi ? 20 : 25,
    marginInner: 25,
    marginOuter: 25,
    headerFromTop: isRaqi ? 20 : 25,
    footerFromBottom: 5,
    styles,
    rules: {
      forbidAutoNumbering: true,
      requireSectionBreaks: true,
      numberFormat: language === 'persian' ? 'persian' : 'arabic',
      afterNumberPunctuation: '.',
      afterLetterPunctuation: ')',
    },
    description: `قالب استاندارد کتاب ${label} ${bookType === 'research' ? 'پژوهشی' : 'آموزشی'} با قطع ${cut} مطابق شیوه‌نامه.`,
    isBuiltIn: true,
  }
}

export const PERSIAN_RAQI_RESEARCH = makeTemplate('persian', 'raqi')
export const PERSIAN_VAZIRI_EDUCATIONAL = makeTemplate('persian', 'vaziri')
export const ARABIC_RAQI_RESEARCH = makeTemplate('arabic', 'raqi')
export const ARABIC_VAZIRI_EDUCATIONAL = makeTemplate('arabic', 'vaziri')

export const BUILTIN_TEMPLATES: BookTemplate[] = [
  PERSIAN_RAQI_RESEARCH,
  PERSIAN_VAZIRI_EDUCATIONAL,
  ARABIC_RAQI_RESEARCH,
  ARABIC_VAZIRI_EDUCATIONAL,
]

export function getTemplateById(id: string): BookTemplate | undefined {
  return BUILTIN_TEMPLATES.find((template) => template.id === id)
}

export function getTemplatesByLanguage(language: BookLanguage): BookTemplate[] {
  return BUILTIN_TEMPLATES.filter((template) => template.language === language)
}

export function getTemplatesByType(bookType: BookType): BookTemplate[] {
  return BUILTIN_TEMPLATES.filter((template) => template.bookType === bookType)
}
