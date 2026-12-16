import assert from 'node:assert/strict'
import test from 'node:test'
import { editorPositionForPlainOffset, isSuggestionSnapshotCurrent, plainOffsetForEditorPosition, resolveSuggestionRange, type EditorTextMap } from './text-map'

function map(text: string): EditorTextMap {
  return { text, positions: Array.from({ length: text.length }, (_, index) => index + 1), protectedRanges: [] }
}

test('resolves an exact suggestion at its original UTF-16 offsets', () => {
  const text = '😀 کتاب کتاب'
  const start = text.lastIndexOf('کتاب')
  assert.deepEqual(resolveSuggestionRange(map(text), {
    startOffset: start, endOffset: start + 4, originalText: 'کتاب',
  }), { from: start + 1, to: start + 5 })
})

test('does not move a stale suggestion to another repeated occurrence', () => {
  const text = 'دفتر کتاب'
  assert.equal(resolveSuggestionRange(map(text), {
    startOffset: 0, endOffset: 4, originalText: 'کتاب',
  }), null)
})

test('rejects inconsistent and out-of-bounds offsets', () => {
  const current = map('کتاب')
  assert.equal(resolveSuggestionRange(current, { startOffset: 0, endOffset: 3, originalText: 'کتاب' }), null)
  assert.equal(resolveSuggestionRange(current, { startOffset: -1, endOffset: 3, originalText: 'کتاب' }), null)
  assert.equal(resolveSuggestionRange(current, { startOffset: 5, endOffset: 5, originalText: '' }), null)
})

test('insertion is anchored only when snapshot is still current', () => {
  const before = map('می رود')
  const insertion = { startOffset: 2, endOffset: 2, originalText: '' }
  assert.equal(isSuggestionSnapshotCurrent(before.text, before), true)
  assert.deepEqual(resolveSuggestionRange(before, insertion), { from: 3, to: 3 })
  assert.equal(isSuggestionSnapshotCurrent(before.text, map('او می رود')), false)
  assert.equal(isSuggestionSnapshotCurrent(undefined, before), false)
})

test('maps a saved caret offset back to the editor and clamps stale offsets', () => {
  const current = map('کتاب من')
  assert.equal(editorPositionForPlainOffset(current, 0), 1)
  assert.equal(editorPositionForPlainOffset(current, 3), 4)
  assert.equal(editorPositionForPlainOffset(current, 99), 7)
  assert.equal(editorPositionForPlainOffset(current, -5), 1)
  assert.equal(editorPositionForPlainOffset(map(''), 3), null)
})

test('maps the editor caret back to a plain-text offset for saving', () => {
  const current = map('کتاب من')
  assert.equal(plainOffsetForEditorPosition(current, 1), 0)
  assert.equal(plainOffsetForEditorPosition(current, 4), 3)
  assert.equal(plainOffsetForEditorPosition(current, 7), 6)
  assert.equal(plainOffsetForEditorPosition(current, 999), 6)
  assert.equal(plainOffsetForEditorPosition(map(''), 4), 0)
})
