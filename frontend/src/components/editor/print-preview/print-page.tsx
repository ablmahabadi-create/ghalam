'use client'

import type { CSSProperties } from 'react'

import { MM_TO_PX, PT_TO_PX, formatPageNumber } from '@/lib/print/settings'
import type { EdgeAlign, PrintSettings } from '@/lib/print/types'
import type { PrintBlock } from '@/lib/print/paginate'
import { getTemplateById } from '@/lib/print/builtin-templates'

type FlowStyle = CSSProperties & Record<string, string | number>

/** متغیرهای CSS تایپوگرافی برای ناحیهٔ متن صفحه. */
export function flowStyle(settings: PrintSettings): FlowStyle {
  const roles = getTemplateById(settings.publisherTemplateId ?? '')?.styles
  return {
    '--pp-body-font': settings.body.fontFamily,
    '--pp-body-size': `${settings.body.fontSizePt * PT_TO_PX}px`,
    '--pp-line': String(settings.body.lineHeight),
    letterSpacing: `${settings.body.letterSpacingEm}em`,
    wordSpacing: `${settings.body.wordSpacingEm}em`,
    fontKerning: settings.body.autoKern ? 'normal' : 'none',
    fontVariantLigatures: settings.body.ligatures ? 'normal' : 'none',
    '--pp-indent': `${settings.body.firstLineIndentMm * MM_TO_PX}px`,
    '--pp-align': settings.body.align === 'justify' ? 'justify' : settings.body.align === 'center' ? 'center' : 'start',
    '--pp-head-font': settings.headings.fontFamily,
    '--pp-h1': `${settings.headings.chapterPt * PT_TO_PX}px`,
    '--pp-h2': `${settings.headings.sectionPt * PT_TO_PX}px`,
    '--pp-h-weight': String(settings.headings.weight),
    '--pp-h2-weight': String(Math.max(400, settings.headings.weight - 150)),
    '--pp-h-line': String(settings.headings.lineHeight),
    '--pp-h-align': settings.headings.align,
    '--pp-h-space': `${settings.headings.spaceBeforeMm * MM_TO_PX}px`,
    '--pp-gap': `${settings.body.paragraphGapMm * MM_TO_PX}px`,
    '--pp-quran-font': roles?.quran?.fontFamily ?? '"KFGQPC Uthman Taha Naskh", "Arabic Typesetting", serif',
    '--pp-quran-size': `${roles?.quran?.fontSize ?? 11}pt`,
    '--pp-arabic-font': roles?.arabicText?.fontFamily ?? 'Taher, "Arabic Typesetting", serif',
    '--pp-cliche-size': `${roles?.cliche?.fontSize ?? 11}pt`,
    '--pp-quote-size': `${roles?.quotation?.fontSize ?? settings.body.fontSizePt}pt`,
    '--pp-quote-indent': `${roles?.quotation?.marginRight ?? 0}cm`,
    '--pp-h3': `${roles?.heading3?.fontSize ?? settings.headings.sectionPt}pt`,
  }
}

function justifyFor(align: EdgeAlign, recto: boolean): CSSProperties['justifyContent'] {
  if (align === 'center') return 'center'
  if (align === 'outer') return recto ? 'flex-start' : 'flex-end'
  return recto ? 'flex-end' : 'flex-start'
}

export interface PrintPageProps {
  number: number
  total: number
  settings: PrintSettings
  blocks: PrintBlock[]
  title: string
  showGuides?: boolean
  widthPx: number
  heightPx: number
  contentTopPx: number
  contentBottomPx: number
  contentWidthPx: number
  padStartPx: number
  padEndPx: number
}

/**
 * یک صفحهٔ چاپی واقعی؛ ابعاد بر حسب پیکسل چاپی (۹۶dpi) و حاشیه‌ها
 * با توجه به زوج/فرد بودن صفحه (عطف داخلی) قرینه می‌شوند.
 */
export function PrintPage({
  number,
  total,
  settings,
  blocks,
  title,
  showGuides = false,
  widthPx,
  heightPx,
  contentTopPx,
  contentBottomPx,
  contentWidthPx,
  padStartPx,
  padEndPx,
}: PrintPageProps) {
  const recto = number % 2 === 1
  const headerText = settings.header.useDocTitle ? title : settings.header.text
  const showHeader = settings.header.enabled && headerText.trim().length > 0
  const showNumber = settings.numbering.enabled

  return (
    <div
      className="q-pp-page"
      data-tone={settings.paper.tone}
      data-texture={settings.paper.texture ? 'on' : 'off'}
      data-page-number={number}
      style={{ width: widthPx, height: heightPx }}
    >
      {showHeader && (
        <div
          className="q-pp-runhead"
          style={{
            top: 0,
            height: contentTopPx,
            insetInlineStart: padStartPx,
            insetInlineEnd: padEndPx,
            justifyContent: justifyFor(settings.header.align, recto),
            fontSize: settings.header.fontSizePt * PT_TO_PX,
            fontFamily: settings.body.fontFamily,
          }}
        >
          <span data-rule={settings.header.rule ? 'on' : 'off'}>{headerText}</span>
        </div>
      )}

      <div
        className="q-pp-flow"
        style={{
          ...flowStyle(settings),
          width: widthPx,
          paddingInlineStart: padStartPx,
          paddingInlineEnd: padEndPx,
          paddingTop: contentTopPx,
          paddingBottom: contentBottomPx,
          height: heightPx,
        }}
      >
        {blocks.map((block) => (
          <div key={block.id} className="q-pp-item" dangerouslySetInnerHTML={{ __html: block.html }} />
        ))}
      </div>

      {showNumber && (
        <div
          className="q-pp-runfoot"
          style={{
            bottom: 0,
            height: contentBottomPx,
            insetInlineStart: padStartPx,
            insetInlineEnd: padEndPx,
            justifyContent: justifyFor(settings.numbering.position, recto),
            fontSize: settings.numbering.fontSizePt * PT_TO_PX,
            fontFamily: settings.body.fontFamily,
          }}
        >
          <span>{formatPageNumber(number, total, settings.numbering.format)}</span>
        </div>
      )}

      {showGuides && (
        <div className="q-pp-guides" aria-hidden="true">
          <div
            className="q-pp-guides__box"
            style={{
              insetBlockStart: contentTopPx,
              insetBlockEnd: contentBottomPx,
              insetInlineStart: padStartPx,
              insetInlineEnd: padEndPx,
            }}
          />
          <div
            className="q-pp-guides__mark"
            style={{ insetBlockStart: 0, insetInlineStart: padStartPx, width: 1, height: heightPx }}
          />
          <div
            className="q-pp-guides__mark"
            style={{ insetBlockStart: 0, insetInlineEnd: padEndPx, width: 1, height: heightPx }}
          />
        </div>
      )}
    </div>
  )
}
