import assert from 'node:assert/strict'
import test from 'node:test'
import { Schema } from '@tiptap/pm/model'
import { EditorState } from '@tiptap/pm/state'
import { buildTextMap, isSuggestionSnapshotCurrent, resolveSuggestionRange } from './text-map'
import { proofreadWithVirastar } from '../proofreading/virastar'
import { proofreadBookText } from '../proofreading/book-proofreading'
import { acknowledgeRecoveryDraft, deleteRecoveryDraft, listRecoveryDrafts, readRecoveryDraft, recoveryTextPreview, writeRecoveryDraft } from './recovery-draft'
import { SaveConflictGate } from './save-conflict-gate'
import { AxiosError, type AxiosAdapter } from 'axios'
import { apiDownload, axiosInstance } from '../api/client'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    codeBlock: { group: 'block', content: 'text*', code: true },
    text: { group: 'inline' },
    hardBreak: { inline: true, group: 'inline', selectable: false },
  },
  marks: { code: {} },
})

function makeDoc(text: string) {
  return schema.node('doc', null, [schema.node('paragraph', null, [schema.text(text)])])
}

test('real editor transaction applies a suggestion at its mapped position', () => {
  const state = EditorState.create({ doc: makeDoc('😀 اين كتاب') })
  const snapshot = buildTextMap(state.doc)
  const suggestion = proofreadWithVirastar(snapshot.text).find((item) => item.originalText === 'ي')
  assert.ok(suggestion)
  assert.equal(isSuggestionSnapshotCurrent(snapshot.text, buildTextMap(state.doc)), true)
  const range = resolveSuggestionRange(snapshot, suggestion)
  assert.ok(range)
  const next = state.apply(state.tr.insertText(suggestion.suggestedText, range.from, range.to))
  assert.equal(next.doc.textContent, '😀 این كتاب')
  assert.equal(isSuggestionSnapshotCurrent(snapshot.text, buildTextMap(next.doc)), false)
})

test('editor code blocks are protected while normal paragraphs can be proofread', () => {
  const doc = schema.node('doc', null, [
    schema.node('codeBlock', null, [schema.text('ي ك\nمي رود')]),
    schema.node('paragraph', null, [schema.text('اين متن است')]),
  ])
  const map = buildTextMap(doc)
  assert.deepEqual(map.protectedRanges, [{ start: 0, end: 'ي ك\nمي رود'.length }])
  const suggestions = proofreadBookText(map)
  assert.ok(suggestions.some((item) => item.originalText === 'ي' && item.startOffset > map.protectedRanges[0]!.end))
  assert.ok(suggestions.every((item) => item.startOffset >= map.protectedRanges[0]!.end))
})

test('recovery acknowledgement retains edits made during an in-flight save', () => {
  const data = new Map<string, string>()
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  try {
    assert.equal(writeRecoveryDraft('chunk', { base: 'A', html: 'C' }), true)
    acknowledgeRecoveryDraft('chunk', 'A', 'B')
    assert.deepEqual(readRecoveryDraft('chunk'), { base: 'B', html: 'C' })
    acknowledgeRecoveryDraft('chunk', 'B', 'C')
    assert.equal(readRecoveryDraft('chunk'), null)
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('file download exposes the server explanation for a rejected export', async () => {
  const previous = axiosInstance.defaults.adapter
  const adapter: AxiosAdapter = async (config) => {
    throw new AxiosError('conflict', 'ERR_BAD_REQUEST', config, undefined, {
      data: new Blob([JSON.stringify({ success: false, message: 'تعداد پاراگراف‌ها تغییر کرده است' })], { type: 'application/json; charset=utf-8' }),
      status: 409, statusText: 'Conflict', headers: {}, config,
    })
  }
  axiosInstance.defaults.adapter = adapter
  try {
    await assert.rejects(() => apiDownload('/api/books/test/export', 'book.docx'), /تعداد پاراگراف‌ها تغییر کرده است/)
  } finally {
    axiosInstance.defaults.adapter = previous
  }
})

test('conflict blocks queued saves permanently, even after resolution', () => {
  const gate = new SaveConflictGate()
  const queuedBeforeConflict = gate.snapshot()
  assert.equal(gate.canSave(queuedBeforeConflict), true)
  gate.block()
  const queuedDuringConflict = gate.snapshot()
  assert.equal(gate.canSave(queuedBeforeConflict), false)
  assert.equal(gate.canSave(queuedDuringConflict), false)
  gate.resolve()
  assert.equal(gate.canSave(queuedBeforeConflict), false)
  assert.equal(gate.canSave(queuedDuringConflict), false)
  assert.equal(gate.canSave(gate.snapshot()), true)
})

test('recovery comparison uses a plain-text preview instead of rendering HTML', () => {
  assert.equal(recoveryTextPreview('<p>متن &amp; کتاب</p><img src="https://example.com/x"><p>&lt;نمونه&gt;</p>'), 'متن & کتاب\n<نمونه>\n')
})

test('different editor instances retain independent drafts and list legacy drafts', () => {
  const data = new Map<string, string>()
  const storage = {
    get length() { return data.size },
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  try {
    writeRecoveryDraft('chunk', { base: 'A', html: 'legacy' })
    writeRecoveryDraft('chunk', { base: 'A', html: 'tab one' }, 'one')
    writeRecoveryDraft('chunk', { base: 'A', html: 'tab two' }, 'two')
    writeRecoveryDraft('other', { base: 'A', html: 'other book' }, 'other')
    assert.deepEqual(new Set(listRecoveryDrafts('chunk').map((item) => item.html)), new Set(['legacy', 'tab one', 'tab two']))
    acknowledgeRecoveryDraft('chunk', 'A', 'tab one', 'one')
    assert.equal(readRecoveryDraft('chunk', 'one'), null)
    assert.deepEqual(readRecoveryDraft('chunk', 'two'), { base: 'A', html: 'tab two' })
    assert.deepEqual(readRecoveryDraft('chunk'), { base: 'A', html: 'legacy' })
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('deleting a selected snapshot leaves other drafts and rejects changed or unrelated drafts', () => {
  const data = new Map<string, string>()
  const storage = {
    get length() { return data.size },
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value) },
    removeItem: (key: string) => { data.delete(key) },
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  try {
    writeRecoveryDraft('chunk', { base: 'A', html: 'one' }, 'one')
    writeRecoveryDraft('chunk', { base: 'A', html: 'two' }, 'two')
    writeRecoveryDraft('other', { base: 'A', html: 'private' }, 'x')
    const one = listRecoveryDrafts('chunk').find((item) => item.html === 'one')!
    const other = listRecoveryDrafts('other')[0]!
    assert.equal(deleteRecoveryDraft('chunk', other), 'error')
    writeRecoveryDraft('chunk', { base: 'A', html: 'new one' }, 'one')
    assert.equal(deleteRecoveryDraft('chunk', one), 'changed')
    assert.equal(readRecoveryDraft('chunk', 'one')?.html, 'new one')
    assert.equal(deleteRecoveryDraft('chunk', listRecoveryDrafts('chunk').find((item) => item.html === 'new one')!), 'deleted')
    assert.equal(readRecoveryDraft('chunk', 'one'), null)
    assert.equal(readRecoveryDraft('chunk', 'two')?.html, 'two')
    assert.equal(readRecoveryDraft('other', 'x')?.html, 'private')
  } finally { Reflect.deleteProperty(globalThis, 'localStorage') }
})

test('recovery fails safely when storage is unavailable', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => { throw new Error('storage unavailable') },
  })
  try {
    assert.equal(writeRecoveryDraft('chunk', { base: 'A', html: 'B' }), false)
    assert.equal(readRecoveryDraft('chunk'), null)
  } finally {
    Reflect.deleteProperty(globalThis, 'localStorage')
  }
})
