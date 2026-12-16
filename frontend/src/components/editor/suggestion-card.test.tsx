import assert from 'node:assert/strict'
import test from 'node:test'
import { JSDOM } from 'jsdom'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { SuggestionCard } from './suggestion-card'
import type { DocumentSuggestion } from '@/types/document'
import type { EditorTextMap } from '@/lib/books/text-map'

const textMap: EditorTextMap = { text: 'می شود', positions: [1, 2, 3, 4, 5, 6], protectedRanges: [] }
const suggestion: DocumentSuggestion = {
  id: 'suggestion-one',
  category: 'Correctness',
  categoryKey: 'correctness',
  status: 'Pending',
  severity: 'Medium',
  title: 'نیم‌فاصله',
  ruleId: 'VIRASTAR',
  startOffset: 0,
  endOffset: 6,
  originalText: 'می شود',
  suggestedText: 'می‌شود',
  explanation: 'نیم‌فاصله درست است.',
}

function setup() {
  const dom = new JSDOM('<div id="root"></div>', { url: 'https://example.test' })
  const globals = globalThis as unknown as Record<string, unknown>
  const saved = { window: globals.window, document: globals.document, navigator: globals.navigator, IS_REACT_ACT_ENVIRONMENT: globals.IS_REACT_ACT_ENVIRONMENT }
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator })) {
    Object.defineProperty(globalThis, key, { value, configurable: true })
  }
  globals.IS_REACT_ACT_ENVIRONMENT = true
  const root = createRoot(dom.window.document.getElementById('root')!)
  const restore = async () => {
    await act(async () => { root.unmount() })
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete globals[key]
      else Object.defineProperty(globalThis, key, { value, configurable: true })
    }
  }
  return { dom, root, restore }
}

test('an expanded proposal offers a book-scoped exception beside accept and dismiss', async () => {
  let exceptions = 0
  const { dom, root, restore } = setup()
  try {
    await act(async () => root.render(
      <SuggestionCard
        suggestion={suggestion}
        textMap={textMap}
        expanded
        active={false}
        busy={false}
        onExpand={() => undefined}
        onActivate={() => undefined}
        onAccept={() => undefined}
        onDismiss={() => undefined}
        onException={() => { exceptions += 1 }}
      />,
    ))
    const buttons = [...dom.window.document.querySelectorAll('button')]
    const exceptionButton = buttons.find((item) => item.textContent?.includes('استثنا شود'))
    assert.ok(exceptionButton, 'دکمهٔ استثنا باید در کارت بازشده دیده شود.')
    assert.match(dom.window.document.body.textContent!, /از «شیوه‌نامهٔ کتاب» می‌توانید بازگردانید/)
    await act(async () => { exceptionButton!.click() })
    assert.equal(exceptions, 1)
  } finally {
    await restore()
  }
})

test('documents without a book do not show the exception action', async () => {
  const { dom, root, restore } = setup()
  try {
    await act(async () => root.render(
      <SuggestionCard
        suggestion={suggestion}
        textMap={textMap}
        expanded
        active={false}
        busy={false}
        onExpand={() => undefined}
        onActivate={() => undefined}
        onAccept={() => undefined}
        onDismiss={() => undefined}
      />,
    ))
    assert.equal(dom.window.document.body.textContent?.includes('استثنا شود'), false)
  } finally {
    await restore()
  }
})
