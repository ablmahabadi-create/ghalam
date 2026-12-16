import type { PagePreset, PageSetup, PrintSettings } from '@/lib/print/types'

export const MM_TO_PX = 96 / 25.4
export const PT_TO_PX = 96 / 72

export const PRINT_SETTINGS_KEY = 'qalam-print-settings'
export const PRINT_PRESETS_KEY = 'qalam-print-presets'

export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  page: {
    widthMm: 145,
    heightMm: 215,
    marginTopMm: 20,
    marginBottomMm: 20,
    marginInnerMm: 20,
    marginOuterMm: 16,
    unit: 'mm',
  },
  body: {
    fontFamily: "'Vazirmatn', system-ui, sans-serif",
    fontSizePt: 11,
    lineHeight: 1.95,
    letterSpacingEm: 0,
    wordSpacingEm: 0,
    autoKern: true,
    ligatures: true,
    paragraphGapMm: 1.6,
    firstLineIndentMm: 6,
    align: 'justify',
  },
  headings: {
    fontFamily: "'Vazirmatn', system-ui, sans-serif",
    chapterPt: 19,
    sectionPt: 13.5,
    weight: 800,
    lineHeight: 1.55,
    align: 'center',
    spaceBeforeMm: 7,
  },
  header: {
    enabled: true,
    useDocTitle: true,
    text: '',
    fontSizePt: 8.5,
    align: 'outer',
    rule: false,
  },
  numbering: {
    enabled: true,
    format: 'page',
    position: 'center',
    fontSizePt: 9.5,
  },
  paper: {
    tone: 'cream',
    texture: true,
  },
}

/** قطع‌های رایج کتاب ایرانی و استانداردهای بین‌المللی. */
export const STANDARD_SIZES: PagePreset[] = [
  { id: 'vaziri', name: 'وزیری (۱۷ × ۲۴)', widthMm: 170, heightMm: 240, marginTopMm: 22, marginBottomMm: 22, marginInnerMm: 22, marginOuterMm: 18 },
  { id: 'roqai', name: 'رقعی (۱۴٫۵ × ۲۱٫۵)', widthMm: 145, heightMm: 215, marginTopMm: 20, marginBottomMm: 20, marginInnerMm: 20, marginOuterMm: 16 },
  { id: 'jibi', name: 'جیبی (۱۱ × ۱۸)', widthMm: 110, heightMm: 180, marginTopMm: 16, marginBottomMm: 16, marginInnerMm: 16, marginOuterMm: 13 },
  { id: 'khashti', name: 'خشتی (۲۱ × ۲۱)', widthMm: 210, heightMm: 210, marginTopMm: 20, marginBottomMm: 20, marginInnerMm: 20, marginOuterMm: 18 },
  { id: 'a5', name: 'A5 (۱۴٫۸ × ۲۱)', widthMm: 148, heightMm: 210, marginTopMm: 20, marginBottomMm: 20, marginInnerMm: 20, marginOuterMm: 16 },
  { id: 'b5', name: 'B5 (۱۷٫۶ × ۲۵)', widthMm: 176, heightMm: 250, marginTopMm: 22, marginBottomMm: 22, marginInnerMm: 22, marginOuterMm: 18 },
  { id: 'a4', name: 'A4 (۲۱ × ۲۹٫۷)', widthMm: 210, heightMm: 297, marginTopMm: 25, marginBottomMm: 25, marginInnerMm: 25, marginOuterMm: 20 },
]

export interface PageGeometry {
  widthPx: number
  heightPx: number
  contentWidthPx: number
  contentHeightPx: number
  marginTopPx: number
  marginBottomPx: number
  marginInnerPx: number
  marginOuterPx: number
}

/** محاسبهٔ ابعاد صفحه و ناحیهٔ متن بر حسب پیکسل چاپی (۹۶dpi). */
export function pageGeometry(page: PageSetup): PageGeometry {
  const widthPx = page.widthMm * MM_TO_PX
  const heightPx = page.heightMm * MM_TO_PX
  const marginTopPx = page.marginTopMm * MM_TO_PX
  const marginBottomPx = page.marginBottomMm * MM_TO_PX
  const marginInnerPx = page.marginInnerMm * MM_TO_PX
  const marginOuterPx = page.marginOuterMm * MM_TO_PX

  return {
    widthPx,
    heightPx,
    marginTopPx,
    marginBottomPx,
    marginInnerPx,
    marginOuterPx,
    // مجموع حاشیهٔ داخلی و بیرونی در هر صفحه ثابت است؛ فقط جای آن‌ها قرینه می‌شود.
    contentWidthPx: Math.max(60, widthPx - marginInnerPx - marginOuterPx),
    contentHeightPx: Math.max(60, heightPx - marginTopPx - marginBottomPx),
  }
}

/** تبدیل میلی‌متر به واحد نمایش کاربر. */
export function fromMm(valueMm: number, unit: 'mm' | 'cm'): number {
  return unit === 'cm' ? Math.round((valueMm / 10) * 100) / 100 : Math.round(valueMm * 10) / 10
}

/** تبدیل واحد نمایش کاربر به میلی‌متر. */
export function toMm(value: number, unit: 'mm' | 'cm'): number {
  return unit === 'cm' ? Math.round(value * 100) / 10 : Math.round(value * 10) / 10
}

const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']

/** عدد فارسی بدون جداکنندهٔ هزارگان (مناسب شمارهٔ صفحه). */
export function faDigits(value: number): string {
  return String(Math.max(0, Math.round(value))).replace(/\d/g, (digit) => FA_DIGITS[Number(digit)] ?? digit)
}

/** قالب‌بندی شمارهٔ صفحه بر اساس تنظیم کاربر. */
export function formatPageNumber(
  page: number,
  total: number,
  format: PrintSettings['numbering']['format'],
): string {
  const current = faDigits(page)
  if (format === 'plain') return current
  if (format === 'dash') return `— ${current} —`
  if (format === 'of') return `${current} از ${faDigits(total)}`
  return `صفحهٔ ${current}`
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** ادغام امن تنظیمات ذخیره‌شده با مقادیر پیش‌فرض (مقاوم در برابر دادهٔ قدیمی/ناقص). */
export function mergeSettings(raw: unknown): PrintSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_PRINT_SETTINGS
  const input = raw as Partial<PrintSettings>
  const page = { ...DEFAULT_PRINT_SETTINGS.page, ...(input.page ?? {}) }
  const body = { ...DEFAULT_PRINT_SETTINGS.body, ...(input.body ?? {}) }
  const headings = { ...DEFAULT_PRINT_SETTINGS.headings, ...(input.headings ?? {}) }
  const header = { ...DEFAULT_PRINT_SETTINGS.header, ...(input.header ?? {}) }
  const numbering = { ...DEFAULT_PRINT_SETTINGS.numbering, ...(input.numbering ?? {}) }
  const paper = { ...DEFAULT_PRINT_SETTINGS.paper, ...(input.paper ?? {}) }

  const num = (value: unknown, fallback: number, min: number, max: number): number =>
    isFiniteNumber(value) ? Math.min(max, Math.max(min, value)) : fallback

  return {
    page: {
      widthMm: num(page.widthMm, 145, 50, 420),
      heightMm: num(page.heightMm, 215, 50, 420),
      marginTopMm: num(page.marginTopMm, 20, 0, 90),
      marginBottomMm: num(page.marginBottomMm, 20, 0, 90),
      marginInnerMm: num(page.marginInnerMm, 20, 0, 90),
      marginOuterMm: num(page.marginOuterMm, 16, 0, 90),
      unit: page.unit === 'cm' ? 'cm' : 'mm',
    },
    ...(typeof input.publisherTemplateId === 'string' ? { publisherTemplateId: input.publisherTemplateId } : {}),
    body: {
      fontFamily: typeof body.fontFamily === 'string' ? body.fontFamily : DEFAULT_PRINT_SETTINGS.body.fontFamily,
      fontSizePt: num(body.fontSizePt, 11, 5, 40),
      lineHeight: num(body.lineHeight, 1.95, 1, 3.5),
      letterSpacingEm: num(body.letterSpacingEm, 0, -0.1, 0.3),
      wordSpacingEm: num(body.wordSpacingEm, 0, -0.2, 1),
      autoKern: body.autoKern !== false,
      ligatures: body.ligatures !== false,
      paragraphGapMm: num(body.paragraphGapMm, 1.6, 0, 20),
      firstLineIndentMm: num(body.firstLineIndentMm, 6, 0, 40),
      align: body.align === 'start' || body.align === 'center' ? body.align : 'justify',
    },
    headings: {
      fontFamily: typeof headings.fontFamily === 'string' ? headings.fontFamily : DEFAULT_PRINT_SETTINGS.headings.fontFamily,
      chapterPt: num(headings.chapterPt, 19, 6, 60),
      sectionPt: num(headings.sectionPt, 13.5, 6, 60),
      weight: num(headings.weight, 800, 300, 900),
      lineHeight: num(headings.lineHeight, 1.55, 1, 3),
      align: headings.align === 'start' ? 'start' : 'center',
      spaceBeforeMm: num(headings.spaceBeforeMm, 7, 0, 40),
    },
    header: {
      enabled: header.enabled !== false,
      useDocTitle: header.useDocTitle !== false,
      text: typeof header.text === 'string' ? header.text : '',
      fontSizePt: num(header.fontSizePt, 8.5, 5, 20),
      align: header.align === 'inner' || header.align === 'center' ? header.align : 'outer',
      rule: header.rule === true,
    },
    numbering: {
      enabled: numbering.enabled !== false,
      format:
        numbering.format === 'plain' || numbering.format === 'dash' || numbering.format === 'of'
          ? numbering.format
          : 'page',
      position: numbering.position === 'inner' || numbering.position === 'outer' ? numbering.position : 'center',
      fontSizePt: num(numbering.fontSizePt, 9.5, 5, 20),
    },
    paper: {
      tone: paper.tone === 'white' || paper.tone === 'dark' ? paper.tone : 'cream',
      texture: paper.texture !== false,
    },
  }
}

export function loadPrintSettings(fallback = DEFAULT_PRINT_SETTINGS): PrintSettings {
  if (typeof window === 'undefined') return fallback
  try {
    // ابتدا تنظیمات شخصی کاربر، سپس پیش‌فرض‌های مدیر، سپس پیش‌فرض‌های کد.
    const raw = window.localStorage.getItem(PRINT_SETTINGS_KEY)
    if (raw) {
      const settings = mergeSettings(JSON.parse(raw))
      if (JSON.stringify(settings) !== JSON.stringify(DEFAULT_PRINT_SETTINGS)) return settings
    }
    const adminRaw = window.localStorage.getItem('qalam-admin-print-defaults')
    if (adminRaw) return mergeSettings(JSON.parse(adminRaw))
    return fallback
  } catch {
    return fallback
  }
}

export function savePrintSettings(settings: PrintSettings): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PRINT_SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // ذخیره‌سازی مرورگر پر است یا در دسترس نیست؛ تنظیمات فقط در همین نشست می‌ماند.
  }
}

export function loadPresets(): PagePreset[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(PRINT_PRESETS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []

    return parsed.flatMap((item) => {
      if (!item || typeof item !== 'object') return []
      const preset = item as Partial<PagePreset>
      if (!preset.name || !isFiniteNumber(preset.widthMm) || !isFiniteNumber(preset.heightMm)) return []
      return [
        {
          id: preset.id ?? `custom-${preset.widthMm}-${preset.heightMm}`,
          name: preset.name,
          widthMm: preset.widthMm,
          heightMm: preset.heightMm,
          marginTopMm: isFiniteNumber(preset.marginTopMm) ? preset.marginTopMm : 20,
          marginBottomMm: isFiniteNumber(preset.marginBottomMm) ? preset.marginBottomMm : 20,
          marginInnerMm: isFiniteNumber(preset.marginInnerMm) ? preset.marginInnerMm : 20,
          marginOuterMm: isFiniteNumber(preset.marginOuterMm) ? preset.marginOuterMm : 16,
        },
      ]
    })
  } catch {
    return []
  }
}

export function savePresets(presets: PagePreset[]): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PRINT_PRESETS_KEY, JSON.stringify(presets))
  } catch {
    // بی‌صدا رد می‌شویم؛ پیش‌تنظیم‌ها در نشست فعلی باقی می‌مانند.
  }
}
