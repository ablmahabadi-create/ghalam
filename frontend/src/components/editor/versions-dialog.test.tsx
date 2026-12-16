import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { AxiosError, type AxiosAdapter } from 'axios'
import { axiosInstance } from '../../lib/api/client'
import { VersionsDialog } from './versions-dialog'

const revision = {
  id: 'r1',
  chapterId: 'chapter-one',
  html: '<p>متن قدیمی</p>',
  plainText: 'متن قدیمی',
  createdByUserId: 'user-one',
  createdAt: '2025-01-01T00:00:00Z',
  reason: 'Save',
  parentRevisionId: null,
}

test('history hands a restore conflict to the editor without reporting success', async () => {
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'https://example.test/' })
  const globals = globalThis as unknown as Record<string, unknown>
  const saved = { window: globals.window, document: globals.document, navigator: globals.navigator, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT }
  Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true })
  Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true })
  Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true })
  globals.IS_REACT_ACT_ENVIRONMENT = true
  const previousAdapter = axiosInstance.defaults.adapter
  let sentRevision: string | null | undefined
  let rejectRestore: (() => void) | undefined
  const adapter: AxiosAdapter = async (config) => {
    if (config.url?.endsWith('/restore')) {
      const body = JSON.parse(config.data as string) as { expectedRevisionId: string | null }
      sentRevision = body.expectedRevisionId
      return new Promise((_resolve, reject) => {
        rejectRestore = () => reject(new AxiosError('conflict', 'ERR_BAD_REQUEST', config, undefined, {
          data: { success: false, message: 'changed' }, status: 409, statusText: 'Conflict', headers: {}, config,
        }))
      })
    }
    const data = config.url?.endsWith('/revisions') ? [revision] : revision
    return { data: { success: true, data }, status: 200, statusText: 'OK', headers: {}, config }
  }
  axiosInstance.defaults.adapter = adapter
  let conflicts = 0
  let restores = 0
  let closed = 0
  const root = createRoot(dom.window.document.getElementById('root')!)
  const click = async (button: Element) => { await act(async () => { button.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true })) }) }
  try {
    await act(async () => { root.render(<VersionsDialog open bookId="book-one" chapterId="chapter-one" onClose={() => { closed++ }} onRestore={() => { restores++ }} getExpectedRevision={() => 'revision-old'} onContentConflict={() => { conflicts++ }} />) })
    const buttons = () => [...dom.window.document.querySelectorAll('button')]
    const versionButton = buttons().find((button) => button.textContent?.includes('ذخیره'))
    assert.ok(versionButton)
    await click(versionButton)
    assert.match(dom.window.document.body.textContent ?? '', /متن قدیمی/)
    const restoreButton = buttons().find((button) => button.textContent?.includes('بازگردانی نسخهٔ انتخابی'))
    assert.ok(restoreButton)
    await click(restoreButton)
    assert.equal(sentRevision, 'revision-old')
    // Escape must not close the dialog while the request is in flight.
    await act(async () => { dom.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    assert.equal(closed, 0)
    assert.ok(rejectRestore)
    await act(async () => { rejectRestore?.(); await Promise.resolve() })
    assert.equal(conflicts, 1)
    assert.equal(closed, 1)
    assert.equal(restores, 0)
  } finally {
    await act(async () => root.unmount())
    axiosInstance.defaults.adapter = previousAdapter
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) Reflect.deleteProperty(globalThis, key)
      else Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
    }
    dom.window.close()
  }
})
