import assert from 'node:assert/strict'
import test from 'node:test'
import { chapterSuggestionToSuggestion, chapterToDocument, chapterHtmlToEditorHtml, isSuggestionStale, stripChapterHtml } from './chapter-view'
import type { ChapterDetail, ChapterSuggestion } from '@/types/book'

const detail: ChapterDetail = {
  chapter: { id: 'chapter-one', bookId: 'book-one', index: 0, title: 'فصل اول', wordCount: 3, isReviewed: false, processingStatus: 'Ready', currentRevisionId: 'rev-current' },
  originalHtml: '<p>متن اصلی</p>',
  currentHtml: '<p>متن ذخیره‌شده</p>',
  revisions: [{ id: 'rev-current', chapterId: 'chapter-one', html: '<p>متن ذخیره‌شده</p>', plainText: 'متن ذخیره شده', createdByUserId: null, createdAt: '2025-01-01T00:00:00Z', reason: 'Save', parentRevisionId: null }],
}

const suggestion: ChapterSuggestion = {
  id: 's1', revisionId: 'rev-old', category: 'Correctness', severity: 'High', start: 0, end: 3,
  originalText: 'متن', suggestedText: 'متن', explanation: 'توضیح', status: 'Pending', source: 'Rule', ruleId: 'R1',
}

test('chapter detail maps to the editor shape with the current revision id', () => {
  const document = chapterToDocument(detail, 'کتاب آزمون')
  assert.equal(document.id, 'chapter-one')
  assert.equal(document.title, 'کتاب آزمون')
  assert.equal(document.content, '<p>متن ذخیره‌شده</p>')
  assert.equal(document.contentRevision, 'rev-current')
  assert.equal(document.plainText, 'متن ذخیره شده')
})

test('a server suggestion for another revision is stale and is not treated as local', () => {
  const mapped = chapterSuggestionToSuggestion(suggestion, 'rev-current')
  assert.equal(mapped.source, 'server')
  assert.equal(mapped.stale, true)
  assert.equal(isSuggestionStale(mapped, 'rev-current'), true)
  assert.equal(isSuggestionStale(chapterSuggestionToSuggestion({ ...suggestion, revisionId: 'rev-current' }, 'rev-current'), 'rev-current'), false)
})

test('server chapter html with raw newlines becomes real editor paragraphs', () => {
  assert.equal(chapterHtmlToEditorHtml('<p>فصل نخست\n\nمتن اول\n\nبند دوم</p>'), '<p>فصل نخست</p><p>متن اول</p><p>بند دوم</p>')
  assert.equal(chapterHtmlToEditorHtml('<p>یک خط</p>'), '<p>یک خط</p>')
  assert.equal(chapterHtmlToEditorHtml('<p>الف\nب</p>'), '<p>الف<br>ب</p>')
})

test('local suggestions are never stale and strip helper keeps paragraph breaks', () => {
  const local = { ...chapterSuggestionToSuggestion(suggestion, null), source: 'local' as const, revisionId: null }
  assert.equal(isSuggestionStale(local, 'rev-other'), false)
  assert.equal(stripChapterHtml('<p>یک</p><p>دو</p>'), 'یک\nدو')
})
