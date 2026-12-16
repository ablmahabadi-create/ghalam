import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'

test('print blocks strip executable HTML while preserving ordinary book structure', async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://example.test/' })
  const globals = globalThis as unknown as Record<string, unknown>
  const saved = { window: globals.window, document: globals.document, DOMParser: globals.DOMParser }
  Object.defineProperty(globalThis, 'window', { value: dom.window, configurable: true })
  Object.defineProperty(globalThis, 'document', { value: dom.window.document, configurable: true })
  Object.defineProperty(globalThis, 'DOMParser', { value: dom.window.DOMParser, configurable: true })
  try {
    const { extractBlocks } = await import('../paginate')
    const blocks = extractBlocks(`
      <h1 dir="rtl">فصل اول</h1>
      <p onclick="window.evil=1">متن <strong>مهم</strong><img src="https://example.test/p.png" onerror="window.evil=1"></p>
      <table><tbody><tr><td colspan="2">خانه</td></tr></tbody></table>
      <a href="javascript:alert(1)">پیوند</a><svg onload="alert(1)"></svg>
      <iframe src="https://evil.test/"></iframe><script>alert(1)</script>
      <p style="background:url(https://evil.test/)">پایان</p>`)
    const root = dom.window.document.createElement('div')
    root.innerHTML = blocks.map((block) => block.html).join('')
    assert.equal(root.querySelector('h1')?.textContent, 'فصل اول')
    assert.equal(root.querySelector('strong')?.textContent, 'مهم')
    assert.equal(root.querySelector('td')?.getAttribute('colspan'), '2')
    assert.equal(root.querySelector('img')?.getAttribute('src'), 'https://example.test/p.png')
    assert.equal(root.querySelector('a')?.hasAttribute('href'), false)
    assert.equal(root.querySelector('script, iframe, svg, [onclick], [onerror], [style]'), null)
    assert.equal(dom.window.document.body.innerHTML, '')
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) Reflect.deleteProperty(globalThis, key)
      else Object.defineProperty(globalThis, key, { value, configurable: true, writable: true })
    }
    dom.window.close()
  }
})
