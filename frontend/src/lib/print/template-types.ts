export type BookLanguage = 'persian' | 'arabic' | 'english'
export type BookSize = 'raqi' | 'vaziri' | 'custom'
export type BookType = 'research' | 'educational' | 'literary' | 'poetry' | 'children' | 'custom'

export interface StyleGuideRules {
  forbidAutoNumbering: boolean
  requireSectionBreaks: boolean
  numberFormat: 'persian' | 'arabic' | 'english'
  afterNumberPunctuation: '.' | ')' | null
  afterLetterPunctuation: ')' | null
}

export interface TypographyStyle {
  fontFamily: string
  fontSize: number
  lineHeight: number
  letterSpacingEm?: number
  wordSpacingEm?: number
  autoKern?: boolean
  ligatures?: boolean
  fontWeight?: 'normal' | 'bold'
  fontStyle?: 'normal' | 'italic'
  textAlign: 'right' | 'left' | 'center' | 'justify-low' | 'justify-high'
  firstLineIndent?: number
  marginBefore?: number
  marginAfter?: number
  marginRight?: number
  hangingIndent?: number
}

export interface BookTemplate {
  id: string
  name: string
  language: BookLanguage
  bookType: BookType
  bookSize: BookSize
  pageWidth: number
  pageHeight: number
  marginTop: number
  marginBottom: number
  marginInner: number
  marginOuter: number
  headerFromTop: number
  footerFromBottom: number
  styles: {
    body: TypographyStyle
    quran?: TypographyStyle
    cliche?: TypographyStyle
    arabicText?: TypographyStyle
    quotation?: TypographyStyle
    footnote?: TypographyStyle
    footnoteEnglish?: TypographyStyle
    sectionNumber?: TypographyStyle
    sectionTitle?: TypographyStyle
    chapterNumber?: TypographyStyle
    heading1?: TypographyStyle
    heading2?: TypographyStyle
    heading3?: TypographyStyle
    references?: TypographyStyle
  }
  rules: StyleGuideRules
  description?: string
  isBuiltIn: boolean
  createdAt?: string
  updatedAt?: string
}
