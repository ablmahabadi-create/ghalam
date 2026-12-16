import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { AxiosAdapter } from 'axios'
import { axiosInstance } from '../../lib/api/client'
import { BookStyleGuideDialog } from './book-style-guide-dialog'
import type { BookStyleGuide } from '../../lib/proofreading/book-style-guide'

test('style guide dialog saves a book-scoped setting and reopens it', async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'https://example.test/' })
  const globals = globalThis as unknown as Record<string, unknown>
  const savedGlobals = { window: globals.window, document: globals.document, navigator: globals.navigator, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT }
  Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true })
  Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true })
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true })
  globals.IS_REACT_ACT_ENVIRONMENT = true
  const previousAdapter = axiosInstance.defaults.adapter
  const initial: BookStyleGuide = { virastarEnabled: true, compoundsEnabled: true, protectedTerms: ['نام خاص'], revision: 'revision-one' }
  let submitted: Record<string, unknown> | undefined
  let received: BookStyleGuide | undefined
  let closed = 0
  const adapter: AxiosAdapter = async (config) => {
    assert.equal(config.url, '/api/books/book-one/style-guide')
    submitted = JSON.parse(config.data as string) as Record<string, unknown>
    return { data: { success: true, data: { ...initial, virastarEnabled: false, revision: 'revision-two' } }, status: 200, statusText: 'OK', headers: {}, config }
  }
  axiosInstance.defaults.adapter = adapter
  const root = createRoot(dom.window.document.getElementById('root')!)
  const render = async (open: boolean, guide: BookStyleGuide) => act(async () => {
    root.render(<BookStyleGuideDialog open={open} bookId="book-one" initial={guide} onClose={() => { closed++ }} onSaved={(result) => { received = result }} />)
  })
  const click = async (element: Element) => act(async () => { element.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })) })
  try {
    await render(true, initial)
    const checkbox = dom.window.document.querySelector('input[type="checkbox"]') as HTMLInputElement
    assert.equal(checkbox.checked, true)
    await click(checkbox)
    assert.equal(checkbox.checked, false)
    const button = [...dom.window.document.querySelectorAll('button')].find((item) => item.textContent === 'ذخیرهٔ شیوه‌نامه')!
    await click(button)
    assert.equal(submitted?.expectedRevision, 'revision-one')
    assert.equal(submitted?.virastarEnabled, false)
    assert.deepEqual(submitted?.protectedTerms, ['نام خاص'])
    assert.equal(closed, 1)
    assert.ok(received)
    await render(false, received)
    await render(true, received)
    assert.equal((dom.window.document.querySelector('input[type="checkbox"]') as HTMLInputElement).checked, false)
    assert.equal((dom.window.document.querySelector('textarea') as HTMLTextAreaElement).value, 'نام خاص')
  } finally {
    await act(async () => root.unmount())
    axiosInstance.defaults.adapter = previousAdapter
    for (const [key, value] of Object.entries(savedGlobals)) {
      if (value === undefined) Reflect.deleteProperty(globalThis, key)
      else Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
    }
    dom.window.close()
  }
})
