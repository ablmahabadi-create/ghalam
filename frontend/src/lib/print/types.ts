/** مدل تنظیمات پیش‌نمایش چاپ کتاب (همهٔ ابعاد در میلی‌متر ذخیره می‌شوند). */

export type TextAlign = 'justify' | 'start' | 'center'

/** تراز افقی محتوای سرصفحه/شمارهٔ صفحه: بیرون (لبه)، داخل (عطف) یا وسط. */
export type EdgeAlign = 'outer' | 'inner' | 'center'

export type PageNumberFormat = 'plain' | 'page' | 'dash' | 'of'

export type PaperTone = 'white' | 'cream' | 'dark'

export type LengthUnit = 'mm' | 'cm'

export interface PageSetup {
  widthMm: number
  heightMm: number
  marginTopMm: number
  marginBottomMm: number
  marginInnerMm: number
  marginOuterMm: number
  unit: LengthUnit
}

export interface BodyTypography {
  fontFamily: string
  fontSizePt: number
  lineHeight: number
  letterSpacingEm: number
  wordSpacingEm: number
  autoKern: boolean
  ligatures: boolean
  paragraphGapMm: number
  firstLineIndentMm: number
  align: TextAlign
}

export interface HeadingTypography {
  fontFamily: string
  chapterPt: number
  sectionPt: number
  weight: number
  lineHeight: number
  align: 'start' | 'center'
  spaceBeforeMm: number
}

export interface RunningHeader {
  enabled: boolean
  useDocTitle: boolean
  text: string
  fontSizePt: number
  align: EdgeAlign
  rule: boolean
}

export interface PageNumbering {
  enabled: boolean
  format: PageNumberFormat
  position: EdgeAlign
  fontSizePt: number
}

export interface PaperStyle {
  tone: PaperTone
  texture: boolean
}

export interface PrintSettings {
  publisherTemplateId?: string
  page: PageSetup
  body: BodyTypography
  headings: HeadingTypography
  header: RunningHeader
  numbering: PageNumbering
  paper: PaperStyle
}

/** پیش‌تنظیم قطع کتاب؛ پیش‌تنظیم‌های کاربر در همان شکل ذخیره می‌شوند. */
export interface PagePreset {
  id: string
  name: string
  widthMm: number
  heightMm: number
  marginTopMm: number
  marginBottomMm: number
  marginInnerMm: number
  marginOuterMm: number
}
