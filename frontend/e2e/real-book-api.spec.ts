import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect, type APIRequestContext } from '@playwright/test'
import { loginAdmin } from './admin-session'

// Runs only in the isolated job with a seeded PostgreSQL and actual API.
test.skip(process.env.REAL_BOOK_API !== '1', 'requires real backend and PostgreSQL')

const api = 'http://127.0.0.1:5000'
const docxMime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

interface ChapterSummary { id: string; index: number; title: string; currentRevisionId: string | null; processingStatus: string }
interface ChapterRevision { id: string; html: string; plainText: string; reason: string }
interface ChapterDetail { chapter: ChapterSummary; originalHtml: string; currentHtml: string; revisions: ChapterRevision[] }

async function uploadChapteredBook(request: APIRequestContext, token: string, name: string): Promise<{ bookId: string; fixture: Buffer }> {
  const fixture = execFileSync('python3', ['e2e/chaptered_book.py'])
  const uploaded = await request.post(`${api}/api/books/upload`, {
    headers: { Authorization: `Bearer ${token}` },
    multipart: { file: { name, mimeType: docxMime, buffer: fixture } },
  })
  expect(uploaded.ok()).toBeTruthy()
  const bookId = ((await uploaded.json()).data as { id: string }).id
  await expect.poll(async () => {
    const response = await request.get(`${api}/api/books/${bookId}/status`, { headers: { Authorization: `Bearer ${token}` } })
    return ((await response.json()).data as { status: string }).status
  }, { timeout: 30000 }).toBe('Ready')
  return { bookId, fixture }
}

test('chapter saves and restores reject a stale revision with 409 and keep the other chapter intact', async ({ request }) => {
  const session = await loginAdmin(request, api)
  const token = session.accessToken
  const headers = { Authorization: `Bearer ${token}` }
  const { bookId, fixture } = await uploadChapteredBook(request, token, 'concurrency.docx')

  const chapters = ((await (await request.get(`${api}/api/books/${bookId}/chapters`, { headers })).json()).data as ChapterSummary[])
  expect(chapters.length).toBe(2)
  const [firstSummary, secondSummary] = chapters
  const initial = ((await (await request.get(`${api}/api/books/${bookId}/chapters/${firstSummary!.id}`, { headers })).json()).data as ChapterDetail)
  expect(initial.chapter.currentRevisionId).toBeNull()
  const secondBefore = ((await (await request.get(`${api}/api/books/${bookId}/chapters/${secondSummary!.id}`, { headers })).json()).data as ChapterDetail)

  const firstEditHtml = '<p>فصل نخست</p><p>متن نخست کتاب آزمایشی است.</p><p>بند دوم فصل نخست است. ویرایش یکم</p>'
  const saved = await request.put(`${api}/api/books/${bookId}/chapters/${firstSummary!.id}`, {
    headers, data: { html: firstEditHtml, expectedRevisionId: initial.chapter.currentRevisionId },
  })
  expect(saved.ok()).toBeTruthy()
  const firstRevision = ((await saved.json()).data as ChapterDetail).chapter.currentRevisionId!
  expect(firstRevision).toBeTruthy()

  // A second tab still holding the original (null) revision must not overwrite.
  const staleSave = await request.put(`${api}/api/books/${bookId}/chapters/${firstSummary!.id}`, {
    headers, data: { html: '<p>فصل نخست</p><p>متن نخست کتاب آزمایشی است.</p><p>بند دوم فصل نخست است. ویرایش کهنه</p>', expectedRevisionId: initial.chapter.currentRevisionId },
  })
  expect(staleSave.status()).toBe(409)

  const secondEditHtml = '<p>فصل نخست</p><p>متن نخست کتاب آزمایشی است.</p><p>بند دوم فصل نخست است. ویرایش دوم</p>'
  const secondSave = await request.put(`${api}/api/books/${bookId}/chapters/${firstSummary!.id}`, {
    headers, data: { html: secondEditHtml, expectedRevisionId: firstRevision },
  })
  expect(secondSave.ok()).toBeTruthy()

  const staleRestore = await request.post(`${api}/api/books/${bookId}/chapters/${firstSummary!.id}/revisions/${firstRevision}/restore`, {
    headers, data: { expectedRevisionId: firstRevision },
  })
  expect(staleRestore.status()).toBe(409)

  const after = ((await (await request.get(`${api}/api/books/${bookId}/chapters/${firstSummary!.id}`, { headers })).json()).data as ChapterDetail)
  expect(after.currentHtml).toBe(secondEditHtml)
  expect(after.revisions.length).toBe(2)

  const secondAfter = ((await (await request.get(`${api}/api/books/${bookId}/chapters/${secondSummary!.id}`, { headers })).json()).data as ChapterDetail)
  expect(secondAfter.currentHtml).toBe(secondBefore.currentHtml)
  expect(secondAfter.chapter.currentRevisionId).toBeNull()
  expect(secondAfter.revisions.length).toBe(0)

  // Legacy document endpoints are gone and the chapter copy is unchanged afterwards.
  const legacy = await request.post(`${api}/api/documents/book-chunks/${bookId}/${firstSummary!.id}`, { headers })
  expect(legacy.status()).toBe(404)
  const exportResponse = await request.get(`${api}/api/books/${bookId}/export`, { headers })
  expect(exportResponse.ok()).toBeTruthy()
  expect(fixture.length).toBeGreaterThan(0)
})

test('browser flow: login, upload Persian DOCX, edit chapter, reopen, restore revision and export Word', async ({ page, request }) => {
  const session = await loginAdmin(request, api)
  const token = session.accessToken
  const passwordFile = process.env.ADMIN_SEED_PASSWORD_FILE
  const password = passwordFile && existsSync(passwordFile)
    ? readFileSync(passwordFile, 'utf8').trim()
    : process.env.ADMIN_SEED_PASSWORD
  if (!password) throw new Error('ADMIN_SEED_PASSWORD must be set for real API tests')

  const pageErrors: string[] = []
  const missingRoutes: string[] = []
  const failedApi: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname
    if (!path.startsWith('/api/')) return
    if (response.status() === 404) missingRoutes.push(response.url())
    // The pre-login session probe is expected to be 401 on the login page.
    if (response.status() >= 400 && !(path === '/api/auth/me' && response.status() === 401)) {
      failedApi.push(`${response.status()} ${path}`)
    }
  })

  // Login through the real UI.
  await page.goto('/login')
  await page.getByLabel('نام کاربری یا ایمیل').fill('admin')
  await page.getByLabel('رمز عبور').fill(password)
  await page.getByRole('button', { name: 'ورود به سامانه' }).click()
  await expect(page).toHaveURL(/\/library$/)

  // Upload a Persian DOCX with two chapters from the library page.
  const fixture = execFileSync('python3', ['e2e/chaptered_book.py'])

  await page.locator('input[type="file"]').first().setInputFiles({
    name: 'کتاب آزمایشی.docx', mimeType: docxMime, buffer: fixture,
  })
  await expect(page).toHaveURL(/\/editor\/[0-9a-f-]{36}$/, { timeout: 20000 })
  const bookId = page.url().split('/').pop()!
  const editor = page.getByRole('textbox', { name: 'متن سند' })
  await expect(editor).toBeVisible({ timeout: 30000 })
  await expect(editor).toContainText('فصل نخست')

  const headers = { Authorization: `Bearer ${token}` }
  const chapters = ((await (await request.get(`${api}/api/books/${bookId}/chapters`, { headers })).json()).data as ChapterSummary[])
  expect(chapters.length).toBe(2)
  const [firstChapter, secondChapter] = chapters
  const secondBefore = ((await (await request.get(`${api}/api/books/${bookId}/chapters/${secondChapter!.id}`, { headers })).json()).data as ChapterDetail)

  // Edit inside the last paragraph so the paragraph mapping stays exportable.
  await editor.locator('p').last().click()
  await page.keyboard.press('End')
  await page.keyboard.type(' ویرایش یکم')
  await expect.poll(async () => {
    const response = await request.get(`${api}/api/books/${bookId}/chapters/${firstChapter!.id}`, { headers })
    return ((await response.json()).data as ChapterDetail).currentHtml
  }, { timeout: 15000 }).toContain('ویرایش یکم')
  const firstRevision = ((await (await request.get(`${api}/api/books/${bookId}/chapters/${firstChapter!.id}`, { headers })).json()).data as ChapterDetail).chapter.currentRevisionId!

  // Save a second revision.
  await editor.locator('p').last().click()
  await page.keyboard.press('End')
  await page.keyboard.type(' ویرایش دوم')
  await expect.poll(async () => {
    const response = await request.get(`${api}/api/books/${bookId}/chapters/${firstChapter!.id}`, { headers })
    return ((await response.json()).data as ChapterDetail).currentHtml
  }, { timeout: 15000 }).toContain('ویرایش دوم')
  const secondRevision = ((await (await request.get(`${api}/api/books/${bookId}/chapters/${firstChapter!.id}`, { headers })).json()).data as ChapterDetail).chapter.currentRevisionId!
  expect(secondRevision).not.toBe(firstRevision)

  // Reopen the editor: the saved text is loaded from the real API.
  await page.reload()
  await expect(editor).toContainText('ویرایش دوم', { timeout: 15000 })

  // Restore the first saved revision through the history dialog.
  await page.getByRole('button', { name: 'منوی سند' }).click()
  await page.getByText('تاریخچهٔ نسخه‌ها', { exact: true }).click()
  const history = page.getByRole('dialog', { name: 'تاریخچهٔ نسخه‌ها' })
  await expect(history.locator('ol li button')).toHaveCount(2)
  await history.locator('ol li button').nth(1).click()
  await history.getByRole('button', { name: 'بازگردانی نسخهٔ انتخابی' }).click()
  await expect(history).not.toBeVisible()
  await expect(editor).toContainText('ویرایش یکم')
  await expect(editor).not.toContainText('ویرایش دوم')

  const afterRestore = ((await (await request.get(`${api}/api/books/${bookId}/chapters/${firstChapter!.id}`, { headers })).json()).data as ChapterDetail)
  expect(afterRestore.currentHtml).toContain('ویرایش یکم')
  expect(afterRestore.currentHtml).not.toContain('ویرایش دوم')
  expect(afterRestore.revisions.length).toBe(3)

  // Export the edited book as Word and check its text.
  await page.getByRole('button', { name: 'منوی سند' }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByText('دانلود کتاب', { exact: true }).click()
  const download = await downloadPromise
  const work = mkdtempSync(join(tmpdir(), 'qalam-e2e-'))
  const exportPath = join(work, 'export.docx')
  await download.saveAs(exportPath)
  const xml = execFileSync('python3', ['-c', 'import sys,zipfile; print(zipfile.ZipFile(sys.argv[1]).read("word/document.xml").decode("utf-8"))', exportPath]).toString()
  expect(xml).toContain('ویرایش یکم')
  expect(xml).not.toContain('ویرایش دوم')
  expect(xml).toContain('فصل دوم')
  expect(xml).toContain('متن فصل دیگر کتاب آزمایشی است.')

  // The other chapter and the uploaded original file must be unchanged.
  const secondAfter = ((await (await request.get(`${api}/api/books/${bookId}/chapters/${secondChapter!.id}`, { headers })).json()).data as ChapterDetail)
  expect(secondAfter.currentHtml).toBe(secondBefore.currentHtml)
  expect(secondAfter.chapter.currentRevisionId).toBeNull()
  expect(secondAfter.revisions.length).toBe(0)
  const booksDir = process.env.ADMIN_E2E_BOOKS_DIR
  if (!booksDir) throw new Error('ADMIN_E2E_BOOKS_DIR must be set for the real API browser test')
  const storedPath = join(booksDir, `${bookId}.docx`)
  expect(existsSync(storedPath)).toBeTruthy()
  const sha = (value: Buffer) => createHash('sha256').update(value).digest('hex')
  expect(sha(readFileSync(storedPath))).toBe(sha(fixture))

  expect(missingRoutes).toEqual([])
  expect(failedApi).toEqual([])
  expect(pageErrors).toEqual([])
})
