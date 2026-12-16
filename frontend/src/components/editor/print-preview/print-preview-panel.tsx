'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { createPortal } from 'react-dom'
import {
  BookOpen,
  Columns2,
  FileDown,
  Maximize2,
  Minus,
  Plus,
  Rows3,
  ScanLine,
  Settings2,
  X,
} from 'lucide-react'

import { flowStyle, PrintPage } from '@/components/editor/print-preview/print-page'
import { PrintSettingsPanel } from '@/components/editor/print-preview/print-settings-panel'
import { cn } from '@/lib/utils'
import { faDigits } from '@/lib/print/settings'
import {
  DEFAULT_PRINT_SETTINGS,
  MM_TO_PX,
  pageGeometry,
} from '@/lib/print/settings'
import {
  fontStack,
  loadStoredFonts,
  loadSystemFontFamilies,
  persistSystemFontFamilies,
  systemFontStack,
  persistFonts,
  readFontFile,
  registerFont,
  type StoredFont,
} from '@/lib/print/fonts'
import { distributePages, extractBlocks, estimateWords, type PrintBlock } from '@/lib/print/paginate'
import type { PrintSettings } from '@/lib/print/types'

const ZOOM_LEVELS = [50, 75, 100] as const
const ROW_GAP = 20

type Zoom = number | 'fit'

function ToolButton({
  label,
  active,
  onClick,
  children,
  title,
}: {
  label?: string
  active?: boolean
  onClick: () => void
  children: React.ReactNode
  title?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? label}
      aria-pressed={active}
      className={cn(
        'inline-flex h-7 items-center gap-1 rounded-[5px] px-1.5 text-[11px] transition',
        active ? 'bg-q-brand-soft font-semibold text-q-brand-ink' : 'text-q-soft hover:bg-q-hover hover:text-q-ink',
      )}
    >
      {children}
      {label && <span className="hidden sm:inline">{label}</span>}
    </button>
  )
}

/**
 * پنل «پیش‌نمایش چاپ کتاب»: صفحه‌بندی واقعی محتوا با ابعاد سانتی‌متری،
 * تایپوگرافی کتابی، حاشیه‌های عطف‌محور، نمای تک/دوصفحه‌ای و خروجی PDF آزمایشی.
 */
export function PrintPreviewPanel({ html, title, onClose, settings, setSettings, publisherDefaults }: {
  html: string
  title: string
  onClose: () => void
  settings: PrintSettings
  setSettings: Dispatch<SetStateAction<PrintSettings>>
  publisherDefaults: PrintSettings
}) {
  const [blocks, setBlocks] = useState<PrintBlock[]>(() => extractBlocks(html))
  const [pages, setPages] = useState<number[][]>([[]])
  const [zoom, setZoom] = useState<Zoom>('fit')
  const [spread, setSpread] = useState(false)
  const [guides, setGuides] = useState(true)
  const [settingsOpen, setSettingsOpen] = useState(true)
  const [viewportWidth, setViewportWidth] = useState(0)
  const [panelWidth, setPanelWidth] = useState(0)
  const autoCollapsed = useRef(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [mounted, setMounted] = useState(false)
  const [customFonts, setCustomFonts] = useState<StoredFont[]>([])
  const [systemFonts, setSystemFonts] = useState<string[]>([])
  const [fontBusy, setFontBusy] = useState(false)
  const [fontRevision, setFontRevision] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)
  const [pendingFont, setPendingFont] = useState<StoredFont | null>(null)

  const panelRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const rowsRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)

  const geo = pageGeometry(settings.page)
  const wordCount = useMemo(() => estimateWords(blocks), [blocks])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => { setSystemFonts(loadSystemFontFamilies()) }, [])

  // ذخیره و بازیابی فونت‌های سفارشی کاربر.
  useEffect(() => {
    const stored = loadStoredFonts()
    if (stored.length === 0) return
    setCustomFonts(stored)
    void Promise.all(stored.map((font) => registerFont(font))).then(() => {
      setFontRevision((value) => value + 1)
    })
  }, [])

  // اندازهٔ کاغذ برای چاپگر/PDF آزمایشی در برگهٔ @page اعمال می‌شود.
  useEffect(() => {
    if (typeof document === 'undefined') return
    const id = 'q-pp-page-style'
    let style = document.getElementById(id) as HTMLStyleElement | null
    if (!style) {
      style = document.createElement('style')
      style.id = id
      document.head.appendChild(style)
    }
    style.textContent = `@media print { @page { size: ${settings.page.widthMm}mm ${settings.page.heightMm}mm; margin: 0; } }`
  }, [settings.page.widthMm, settings.page.heightMm])

  // تبدیل زندهٔ محتوای ویرایشگر به بلوک‌های صفحه‌پذیر (با تأخیر کوتاه هنگام تایپ).
  useEffect(() => {
    const delay = firstRender.current ? 0 : 120
    firstRender.current = false
    const timer = window.setTimeout(() => setBlocks(extractBlocks(html)), delay)
    return () => window.clearTimeout(timer)
  }, [html])

  const gap = settings.body.paragraphGapMm * MM_TO_PX

  // صفحه‌بندی بر پایهٔ ارتفاع واقعی هر بلوک در عرض ناحیهٔ متن.
  useLayoutEffect(() => {
    const element = measureRef.current
    if (!element) return

    const compute = () => {
      const heights = Array.from(element.children).map((child) => (child as HTMLElement).offsetHeight)
      const next = distributePages(heights, geo.contentHeightPx, gap, (index) => {
        const kind = blocks[index]?.kind
        return kind === 'heading' || kind === 'section'
      })
      setPages(next)
      setCurrentPage((value) => Math.min(Math.max(1, value), next.length))
    }

    compute()

    let cancelled = false
    if (typeof document !== 'undefined' && document.fonts) {
      void document.fonts.ready.then(() => {
        if (!cancelled) compute()
      })
    }

    return () => {
      cancelled = true
    }
  }, [blocks, settings.page, settings.body, settings.headings, geo.contentHeightPx, gap, fontRevision])

  // در پنل‌های باریک، تنظیمات روی صفحه‌ها می‌لغزد تا اندازهٔ واقعی صفحه حفظ شود.
  useEffect(() => {
    const element = panelRef.current
    if (!element) return

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) setPanelWidth(entry.contentRect.width)
    })
    observer.observe(element)
    setPanelWidth(element.clientWidth)

    return () => observer.disconnect()
  }, [])

  // در پنل‌های باریک، تنظیمات بسته شروع می‌شود تا خودِ صفحه دیده شود.
  useEffect(() => {
    if (autoCollapsed.current || panelWidth === 0) return
    autoCollapsed.current = true
    if (panelWidth < 620) setSettingsOpen(false)
  }, [panelWidth])

  // اندازهٔ ناحیهٔ نمایش برای «تناسب با صفحه».
  useEffect(() => {
    const element = viewportRef.current
    if (!element) return

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry) setViewportWidth(entry.contentRect.width)
    })
    observer.observe(element)
    setViewportWidth(element.clientWidth)

    return () => observer.disconnect()
  }, [])

  const baseWidth = spread ? geo.widthPx * 2 + 12 : geo.widthPx
  const available = Math.max(140, viewportWidth - 40)
  const fitScale = Math.min(1, available / baseWidth)
  const scale = zoom === 'fit' ? Math.max(0.15, fitScale) : Math.max(0.15, Math.min(3, zoom / 100))
  const scalePercent = Math.round(scale * 100)

  // هر ردیف، شمارهٔ صفحه‌ها را نگه می‌دارد (نه شمارهٔ بلوک‌ها).
  const rows = useMemo(() => {
    if (!spread) return pages.map((_, index) => ({ key: `single-${index}`, pageIndexes: [index] }))
    const result: { key: string; pageIndexes: number[] }[] = []
    if (pages.length > 0) result.push({ key: 'row-0', pageIndexes: [0] })
    for (let index = 1; index < pages.length; index += 2) {
      result.push({
        key: `row-${index}`,
        pageIndexes: [index, index + 1].filter((value) => value < pages.length),
      })
    }
    return result
  }, [pages, spread])

  const blocksFor = useCallback(
    (indexes: number[]) => indexes.map((index) => blocks[index]).filter((block): block is PrintBlock => Boolean(block)),
    [blocks],
  )

  const handleScroll = useCallback(() => {
    const viewport = viewportRef.current
    const container = rowsRef.current
    if (!viewport || !container) return

    // موقعیت صفحه‌ها با مستطیل دید سنجیده می‌شود؛ offsetTop نسبت به ردیف خودش است
    // و در چند ردیف، شمارهٔ صفحه را اشتباه نشان می‌داد.
    const threshold = viewport.getBoundingClientRect().top + viewport.clientHeight * 0.4
    let visible = 1
    let rowTop = Number.NEGATIVE_INFINITY
    container.querySelectorAll<HTMLElement>('[data-page-number]').forEach((node) => {
      const top = node.getBoundingClientRect().top
      if (top > threshold) return
      const number = Number(node.dataset.pageNumber ?? 1)
      if (top > rowTop + 1) {
        rowTop = top
        visible = number
      } else if (Math.abs(top - rowTop) <= 1 && number < visible) {
        // در نمای دوصفحه‌ای، صفحهٔ کوچک‌تر (صفحهٔ سمت راست) صفحهٔ جاری است.
        visible = number
      }
    })
    setCurrentPage(visible)
  }, [])

  const handlePrint = useCallback(() => {
    setNotice('در پنجرهٔ چاپ مرورگر می‌توانید «ذخیره به صورت PDF» را انتخاب کنید. خروجی مربوط به بخش نمایش‌داده‌شده است.')
    document.body.classList.add('q-pp-printing')
    const cleanup = () => {
      document.body.classList.remove('q-pp-printing')
      window.removeEventListener('afterprint', cleanup)
    }
    window.addEventListener('afterprint', cleanup)
    try {
      window.print()
    } finally {
      // Some browsers omit afterprint; cleanup must not leave the app in print mode.
      window.setTimeout(cleanup, 60000)
    }
  }, [])

  const installFont = useCallback(
    async (file: File) => {
      // اگر فونتی در انتظار تأیید باشد، آن را لغو می‌کنیم تا فونت جدید جایگزین شود.
      setPendingFont(null)
      setFontBusy(true)
      setNotice(null)
      try {
        const stored = await readFontFile(file)
        const ok = await registerFont(stored)
        if (!ok) {
          setNotice('این فایل فونت قابل بارگذاری نبود؛ فایل سالم .ttf یا .woff2 انتخاب کنید.')
          return
        }

        // پیش‌نمایش قبل از اعمال: فونت ثبت می‌شود اما تا تأیید کاربر ذخیره نمی‌گردد.
        setPendingFont(stored)
        setNotice(null)
      } catch (cause) {
        setNotice(cause instanceof Error ? cause.message : 'بارگذاری فونت ناموفق بود.')
      } finally {
        setFontBusy(false)
      }
    },
    [customFonts],
  )

  const removeFont = useCallback(
    (id: string) => {
      const next = customFonts.filter((font) => font.id !== id)
      setCustomFonts(next)
      persistFonts(next)
      setSettings((current) => {
        const removed = customFonts.find((font) => font.id === id)
        const stack = removed ? fontStack(removed.family) : null
        if (!stack) return current
        return {
          ...current,
          body: {
            ...current.body,
            fontFamily: current.body.fontFamily === stack ? DEFAULT_PRINT_SETTINGS.body.fontFamily : current.body.fontFamily,
          },
          headings: {
            ...current.headings,
            fontFamily:
              current.headings.fontFamily === stack
                ? DEFAULT_PRINT_SETTINGS.headings.fontFamily
                : current.headings.fontFamily,
          },
        }
      })
    },
    [customFonts],
  )

  const confirmFont = useCallback(() => {
    if (!pendingFont) return
    const next = [...customFonts, pendingFont]
    setCustomFonts(next)
    const persisted = persistFonts(next)
    setFontRevision((value) => value + 1)
    setSettings((current) => ({
      ...current,
      body: { ...current.body, fontFamily: fontStack(pendingFont.family) },
    }))
    if (!persisted) {
      setNotice('فضای ذخیره‌سازی مرورگر برای این فونت کافی نبود؛ تا پایان این نشست در دسترس است.')
    }
    setPendingFont(null)
  }, [pendingFont, customFonts])

  const cancelFont = useCallback(() => {
    setPendingFont(null)
  }, [])

  const zoomIn = () => setZoom(Math.min(300, scalePercent + 10))
  const zoomOut = () => setZoom(Math.max(15, scalePercent - 10))

  // در پنل‌های بسیار باریک تنظیمات تمام‌عرض روی صفحه می‌لغزد؛ در بقیهٔ حالت‌ها
  // ستون تنظیمات جای خودش را در چیدمان می‌گیرد تا صفحهٔ کتاب زیرش پنهان نشود.
  const overlaySettings = panelWidth > 0 && panelWidth < 620
  const settingsNode = (
    <PrintSettingsPanel
      settings={settings}
      onChange={setSettings}
      onReset={() => {
        setSettings(publisherDefaults)
        setNotice(null)
      }}
      customFonts={customFonts}
      systemFonts={systemFonts}
      onChooseSystemFont={(family) => {
        const next = [...new Set([...systemFonts, family])]
        setSystemFonts(next)
        if (!persistSystemFontFamilies(next)) setNotice('ذخیرهٔ نام فونت در مرورگر ممکن نبود؛ این انتخاب فقط در این نشست در دسترس است.')
        else setNotice(null)
        setSettings((current) => ({ ...current, body: { ...current.body, fontFamily: systemFontStack(family) } }))
      }}
      onInstallFont={(file) => void installFont(file)}
      onRemoveFont={removeFont}
      fontBusy={fontBusy}
      notice={notice}
      pendingFont={pendingFont}
      onConfirmFont={confirmFont}
      onCancelFont={cancelFont}
    />
  )

  return (
    <div ref={panelRef} className="flex h-full min-h-0 flex-col bg-q-surface">
      <header className="flex h-11 shrink-0 items-center gap-2 border-b border-q-line bg-q-surface px-2.5">
        <BookOpen className="size-4 text-q-brand-ink" />
        <span className="text-[12.5px] font-semibold text-q-ink">پیش‌نمایش چاپ</span>
        <span className="rounded-full bg-q-hover px-2 py-0.5 text-[10px] tabular-nums text-q-soft">
          صفحهٔ {faDigits(currentPage)} از {faDigits(Math.max(1, pages.length))}
        </span>
        <span className="hidden text-[10px] text-q-faint lg:inline">· {faDigits(wordCount)} واژه</span>

        <div className="ms-auto flex items-center gap-0.5">
          <ToolButton label="تنظیمات" active={settingsOpen} onClick={() => setSettingsOpen((value) => !value)}>
            <Settings2 className="size-3.5" />
          </ToolButton>
          <ToolButton label="چاپ / PDF" title="چاپ یا ذخیرهٔ PDF با مرورگر" onClick={handlePrint}>
            <FileDown className="size-3.5" />
          </ToolButton>
          <button
            type="button"
            onClick={onClose}
            className="ms-1 inline-flex size-7 items-center justify-center rounded-[5px] text-q-soft transition hover:bg-q-hover hover:text-q-ink"
            aria-label="بستن پیش‌نمایش چاپ"
          >
            <X className="size-4" />
          </button>
        </div>
      </header>

      <div className="q-no-scrollbar flex h-9 shrink-0 items-center gap-1 overflow-x-auto border-b border-q-line bg-q-surface px-2">
        <div className="flex items-center rounded-[5px] border border-q-line">
          <button
            type="button"
            onClick={zoomOut}
            className="inline-flex size-7 items-center justify-center text-q-soft transition hover:text-q-ink"
            aria-label="کوچک‌تر"
          >
            <Minus className="size-3" />
          </button>
          <span className="min-w-[38px] text-center text-[10.5px] tabular-nums text-q-ink">
            ٪{faDigits(scalePercent)}
          </span>
          <button
            type="button"
            onClick={zoomIn}
            className="inline-flex size-7 items-center justify-center text-q-soft transition hover:text-q-ink"
            aria-label="بزرگ‌تر"
          >
            <Plus className="size-3" />
          </button>
        </div>

        {ZOOM_LEVELS.map((level) => (
          <button
            key={level}
            type="button"
            onClick={() => setZoom(level)}
            className={cn(
              'inline-flex h-7 items-center rounded-[5px] px-1.5 text-[10.5px] tabular-nums transition',
              zoom === level
                ? 'bg-q-brand-soft font-semibold text-q-brand-ink'
                : 'text-q-soft hover:bg-q-hover hover:text-q-ink',
            )}
            title={level === 100 ? 'اندازهٔ واقعی' : undefined}
          >
            ٪{faDigits(level)}
          </button>
        ))}

        <ToolButton active={zoom === 'fit'} onClick={() => setZoom('fit')} title="تناسب با اندازهٔ صفحه">
          <Maximize2 className="size-3.5" />
        </ToolButton>

        <div className="mx-1 h-5 w-px bg-q-line" />

        <ToolButton
          label={spread ? 'دوصفحه‌ای' : 'تک‌صفحه'}
          active={spread}
          onClick={() => setSpread((value) => !value)}
          title="نمای دوصفحه‌ای باز کتاب"
        >
          {spread ? <Columns2 className="size-3.5" /> : <Rows3 className="size-3.5" />}
        </ToolButton>

        <ToolButton label="خطوط راهنما" active={guides} onClick={() => setGuides((value) => !value)}>
          <ScanLine className="size-3.5" />
        </ToolButton>

        <span className="ms-auto hidden text-[10px] tabular-nums text-q-faint sm:inline">
          {faDigits(settings.page.widthMm)} × {faDigits(settings.page.heightMm)} mm
        </span>
      </div>

      <div className="relative flex min-h-0 flex-1">
        <div
          ref={viewportRef}
          onScroll={handleScroll}
          className="q-pp-canvas q-scroll relative min-w-0 flex-1 overflow-auto"
        >
          <div className="flex min-h-full flex-col items-center gap-7 px-5 py-6">
            {blocks.length === 0 ? (
              <div className="mt-16 max-w-[260px] text-center">
                <p className="text-[12px] font-medium text-q-soft">هنوز متنی برای صفحه‌بندی نیست</p>
                <p className="mt-1 text-[11px] leading-6 text-q-faint">
                  با نوشتن در ویرایشگر، صفحه‌های کتاب اینجا به‌صورت زنده ساخته می‌شوند.
                </p>
              </div>
            ) : (
              <div ref={rowsRef} className="relative flex flex-col items-center gap-7">
                {rows.map((row) => {
                  const isSpreadRow = spread && row.pageIndexes.length === 2
                  const lonePage = spread && row.pageIndexes.length === 1 ? (row.pageIndexes[0] ?? 0) : null
                  return (
                    <div
                      key={row.key}
                      className="relative flex items-start gap-0"
                      style={{
                        width: (spread ? geo.widthPx * 2 : geo.widthPx) * scale,
                        height: geo.heightPx * scale,
                        // صفحهٔ تنها در نمای دوصفحه‌ای، سمت خودش (فرد: راست، زوج: چپ) می‌نشیند.
                        justifyContent:
                          lonePage !== null ? ((lonePage + 1) % 2 === 1 ? 'flex-start' : 'flex-end') : undefined,
                      }}
                    >
                      {isSpreadRow && <span className="q-pp-spread__fold" aria-hidden="true" />}
                      {(isSpreadRow ? [...row.pageIndexes].reverse() : row.pageIndexes).map((pageIndex) => {
                        const pageNumber = pageIndex + 1
                        return (
                          <div
                            key={pageIndex}
                            className="shrink-0"
                            style={{
                              width: geo.widthPx * scale,
                              height: geo.heightPx * scale,
                            }}
                          >
                            <div
                              style={{
                                width: geo.widthPx,
                                height: geo.heightPx,
                                transform: `scale(${scale})`,
                                // در چیدمان راست‌به‌چپ صفحه از لبهٔ راست مقیاس می‌شود،
                                // وگرنه در زوم‌های کمتر از ۱۰۰٪ محتوا از کادر بیرون می‌زند.
                                transformOrigin: 'top right',
                              }}
                            >
                              <PrintPage
                                number={pageNumber}
                                total={pages.length}
                                settings={settings}
                                blocks={blocksFor(pages[pageIndex] ?? [])}
                                title={title}
                                showGuides={guides}
                                widthPx={geo.widthPx}
                                heightPx={geo.heightPx}
                                contentTopPx={geo.marginTopPx}
                                contentBottomPx={geo.marginBottomPx}
                                contentWidthPx={geo.contentWidthPx}
                                padStartPx={
                                  (pageNumber % 2 === 1 ? settings.page.marginOuterMm : settings.page.marginInnerMm) *
                                  MM_TO_PX
                                }
                                padEndPx={
                                  (pageNumber % 2 === 1 ? settings.page.marginInnerMm : settings.page.marginOuterMm) *
                                  MM_TO_PX
                                }
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            )}

            <p className="pt-1 text-[10px] tabular-nums text-q-faint">
              {faDigits(pages.length)} صفحه · {faDigits(wordCount)} واژه
            </p>
          </div>

          {/* ظرف اندازه‌گیری پنهان؛ ارتفاع واقعی بلوک‌ها را برای صفحه‌بندی می‌دهد. */}
          <div
            ref={measureRef}
            aria-hidden="true"
            className="q-pp-flow q-pp-measure"
            style={{ ...flowStyle(settings), width: geo.contentWidthPx }}
          >
            {blocks.map((block) => (
              <div key={block.id} className="q-pp-item" dangerouslySetInnerHTML={{ __html: block.html }} />
            ))}
          </div>
        </div>

        {settingsOpen &&
          (overlaySettings ? (
            <div className="absolute inset-x-0 inset-y-0 z-20 flex w-full flex-col border-s border-q-line bg-q-surface shadow-2xl">
              {settingsNode}
            </div>
          ) : (
            <div className="flex w-[286px] shrink-0 flex-col border-s border-q-line bg-q-surface">
              {settingsNode}
            </div>
          ))}
      </div>

      {mounted &&
        createPortal(
          <div className="q-pp-print-host">
            {pages.map((indexes, index) => (
              <PrintPage
                key={`print-${index}`}
                number={index + 1}
                total={pages.length}
                settings={settings}
                blocks={blocksFor(indexes)}
                title={title}
                widthPx={geo.widthPx}
                heightPx={geo.heightPx}
                contentTopPx={geo.marginTopPx}
                contentBottomPx={geo.marginBottomPx}
                contentWidthPx={geo.contentWidthPx}
                padStartPx={
                  ((index + 1) % 2 === 1 ? settings.page.marginOuterMm : settings.page.marginInnerMm) * MM_TO_PX
                }
                padEndPx={
                  ((index + 1) % 2 === 1 ? settings.page.marginInnerMm : settings.page.marginOuterMm) * MM_TO_PX
                }
              />
            ))}
          </div>,
          document.body,
        )}
    </div>
  )
}
