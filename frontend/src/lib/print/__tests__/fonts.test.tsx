import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { loadSystemFontFamilies, persistSystemFontFamilies, querySystemFontFamilies, systemFamilyFromStack, systemFontStack } from '../fonts'
import { TypographyPanel } from '../../../components/editor/print-preview/typography-panel'
import { DEFAULT_PRINT_SETTINGS } from '../settings'

test('system font picker requests permission on click, selects a family and supports file fallback', async () => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://example.test' })
  const globals = globalThis as unknown as Record<string, unknown>
  const saved = { window: globals.window, document: globals.document, navigator: globals.navigator, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT }
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator })) Object.defineProperty(globalThis, key, { value, configurable: true })
  globals.IS_REACT_ACT_ENVIRONMENT = true
  let requests = 0
  Object.assign(dom.window, { queryLocalFonts: async () => { requests++; return [{ family: 'Test Font' }, { family: 'Test Font' }, { family: 'Other' }] } })
  let selected = ''
  const root = createRoot(dom.window.document.getElementById('root')!)
  try {
    await act(async () => root.render(<TypographyPanel settings={DEFAULT_PRINT_SETTINGS} onChange={() => {}} customFonts={[]} systemFonts={[]} onChooseSystemFont={(family) => { selected = family }} onInstallFont={() => {}} onRemoveFont={() => {}} fontBusy={false} pendingFont={null} onConfirmFont={() => {}} onCancelFont={() => {}} />))
    assert.equal(requests, 0)
    const button = [...dom.window.document.querySelectorAll('button')].find((item) => item.textContent?.includes('افزودن فونت'))!
    await act(async () => { button.click(); await Promise.resolve() })
    assert.equal(requests, 1)
    const select = dom.window.document.querySelector('select[aria-label="فونت‌های نصب‌شده"]') as HTMLSelectElement
    assert.deepEqual([...select.options].map((option) => option.value).sort(), ['Other', 'Test Font'])
    assert.match(dom.window.document.body.textContent!, /انتخاب فایل فونت از دستگاه/)
    await act(async () => { select.value = 'Test Font'; select.dispatchEvent(new dom.window.Event('change', { bubbles: true })) })
    assert.equal(selected, 'Test Font')
    assert.equal(persistSystemFontFamilies([selected, selected, '\n']), true)
    assert.deepEqual(loadSystemFontFamilies(), ['Test Font'])
    assert.equal(systemFamilyFromStack(systemFontStack('a"b\\c')), 'a"b\\c')
    assert.equal(systemFamilyFromStack("'QalamFont-123', 'Vazirmatn', sans-serif"), undefined)
    assert.equal(systemFamilyFromStack("'Vazirmatn', system-ui, sans-serif"), undefined)
    assert.throws(() => systemFontStack('bad\uD800'))
    assert.equal(systemFontStack('a"b\\c'), '"a\\"b\\\\c", \'Vazirmatn\', sans-serif')
    delete (dom.window as unknown as { queryLocalFonts?: unknown }).queryLocalFonts
    await assert.rejects(querySystemFontFamilies(), /پشتیبانی نمی‌کند/)
    await act(async () => { button.click(); await Promise.resolve() })
    assert.match(dom.window.document.body.textContent!, /پشتیبانی نمی‌کند/)
    assert.match(dom.window.document.body.textContent!, /انتخاب فایل فونت از دستگاه/)
  } finally {
    await act(async () => root.unmount())
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) Reflect.deleteProperty(globalThis, key)
      else Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
    }
    dom.window.close()
  }
})
