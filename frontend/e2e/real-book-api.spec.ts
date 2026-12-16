import { execFileSync } from 'node:child_process'
import { test, expect } from '@playwright/test'
import { loginAdmin } from './admin-session'

// Runs only in the isolated CI job with a seeded PostgreSQL and actual API.
test.skip(process.env.REAL_BOOK_API !== '1', 'requires real backend and PostgreSQL')

test('a synthetic uploaded book survives two-tab saves and rejects stale restore', async ({ context, request }) => {
  const session = await loginAdmin(request)
  const headers = { Authorization: `Bearer ${session.accessToken}` }
  const fixture = execFileSync('python3', ['e2e/synthetic_book.py'])
  const uploaded = await request.post('http://127.0.0.1:5000/api/books/upload', { headers, multipart: { file: { name: 'synthetic.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: fixture } } })
  expect(uploaded.ok()).toBeTruthy()
  const bookId = ((await uploaded.json()).data as { id: string }).id
  await expect.poll(async () => {
    const response = await request.get(`http://127.0.0.1:5000/api/books/${bookId}/status`, { headers })
    return ((await response.json()).data as { status: string }).status
  }, { timeout: 30000 }).toBe('Ready')

  // Two uploads by the same account must never share the original Word file.
  const secondFixture = execFileSync('python3', ['e2e/synthetic_book.py', 'متن متفاوت کتاب دوم'])
  const secondUpload = await request.post('http://127.0.0.1:5000/api/books/upload', { headers, multipart: { file: { name: 'second.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: secondFixture } } })
  expect(secondUpload.ok()).toBeTruthy()
  const secondBookId = ((await secondUpload.json()).data as { id: string }).id
  await expect.poll(async () => {
    const response = await request.get(`http://127.0.0.1:5000/api/books/${secondBookId}/status`, { headers })
    return ((await response.json()).data as { status: string }).status
  }, { timeout: 30000 }).toBe('Ready')
  async function exportedXml(id: string) {
    const response = await request.get(`http://127.0.0.1:5000/api/books/${id}/export`, { headers })
    expect(response.ok()).toBeTruthy()
    return execFileSync('python3', ['-c', 'import io,sys,zipfile; print(zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())).read("word/document.xml").decode())'], { input: await response.body() }).toString()
  }
  expect(await exportedXml(bookId)).toContain('متن نخست کتاب آزمایشی است.')
  expect(await exportedXml(secondBookId)).toContain('متن متفاوت کتاب دوم')
  const withFont = await request.get(`http://127.0.0.1:5000/api/books/${bookId}/export`, { headers, params: { bodyFont: 'Test System Font', headingFont: 'Test Heading' } })
  expect(withFont.ok()).toBeTruthy()
  const fontXml = execFileSync('python3', ['-c', 'import io,sys,zipfile; print(zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())).read("word/document.xml").decode())'], { input: await withFont.body() }).toString()
  expect(fontXml).toContain('Test System Font')
  const invalidFont = await request.get(`http://127.0.0.1:5000/api/books/${bookId}/export`, { headers, params: { bodyFont: 'x'.repeat(161) } })
  expect(invalidFont.status()).toBe(400)

  const chunkResponse = await request.get(`http://127.0.0.1:5000/api/books/${bookId}/chunks`, { headers })
  const chunks = (await chunkResponse.json()).data as { id: string }[]
  expect(chunks.length).toBeGreaterThan(0)
  const openResponse = await request.post(`http://127.0.0.1:5000/api/documents/book-chunks/${bookId}/${chunks[0]!.id}`, { headers })
  expect(openResponse.ok()).toBeTruthy()
  const document = (await openResponse.json()).data as { id: string; content: string; contentRevision: string }
  const initialContent = document.content

  // A → B → A must not make the old tab's original revision current again.
  const change = await request.put(`http://127.0.0.1:5000/api/documents/${document.id}`, { headers, data: { content: '<p>تغییر میانی</p>', expectedContent: initialContent, expectedRevision: document.contentRevision } })
  expect(change.ok()).toBeTruthy()
  const intermediate = (await change.json()).data as { content: string; contentRevision: string }
  const revert = await request.put(`http://127.0.0.1:5000/api/documents/${document.id}`, { headers, data: { content: initialContent, expectedContent: intermediate.content, expectedRevision: intermediate.contentRevision } })
  expect(revert.ok()).toBeTruthy()
  const current = (await revert.json()).data as { content: string; contentRevision: string }
  expect(current.content).toBe(initialContent)
  expect(current.contentRevision).not.toBe(document.contentRevision)
  const staleAba = await request.put(`http://127.0.0.1:5000/api/documents/${document.id}`, { headers, data: { content: '<p>ویرایش قدیمی</p>', expectedContent: initialContent, expectedRevision: document.contentRevision } })
  expect(staleAba.status()).toBe(409)
  const abaVersions = await request.get(`http://127.0.0.1:5000/api/documents/${document.id}/versions`, { headers })
  const abaVersion = ((await abaVersions.json()).data as { id: string }[])[0]!
  const staleAbaRestore = await request.post(`http://127.0.0.1:5000/api/documents/${document.id}/versions/${abaVersion.id}/restore`, { headers, data: { expectedContent: initialContent, expectedRevision: document.contentRevision } })
  expect(staleAbaRestore.status()).toBe(409)
  expect(((await (await request.get(`http://127.0.0.1:5000/api/documents/${document.id}`, { headers })).json()).data as { content: string }).content).toBe(initialContent)

  await context.addCookies([
    { name: 'qa_session', value: session.accessToken, url: 'http://127.0.0.1:3000', httpOnly: true, sameSite: 'Strict' },
    { name: 'qa_refresh', value: session.refreshToken, url: 'http://127.0.0.1:3000', httpOnly: true, sameSite: 'Strict' },
  ])
  const first = await context.newPage()
  const second = await context.newPage()
  await first.goto(`/editor/${bookId}`)
  const visibleCookies = await first.evaluate(() => window.document.cookie)
  expect(visibleCookies).not.toContain(session.accessToken)
  expect(visibleCookies).not.toContain(session.refreshToken)
  await second.goto(`/editor/${bookId}`)
  const firstEditor = first.getByRole('textbox', { name: 'متن سند' })
  const secondEditor = second.getByRole('textbox', { name: 'متن سند' })
  await expect(firstEditor).toBeVisible()
  await expect(secondEditor).toBeVisible()
  await first.getByRole('button', { name: 'شیوه‌نامهٔ این کتاب' }).click()
  const style = first.getByRole('dialog', { name: 'شیوه‌نامهٔ این کتاب' })
  await style.getByLabel('پیشنهادهای عمومی نگارشی و نویسه‌ها').uncheck()
  await style.getByRole('button', { name: 'ذخیرهٔ شیوه‌نامه' }).click()
  await expect(style).not.toBeVisible()
  await first.getByRole('button', { name: 'شیوه‌نامهٔ این کتاب' }).click()
  await expect(style.getByLabel('پیشنهادهای عمومی نگارشی و نویسه‌ها')).not.toBeChecked()
  await style.getByRole('button', { name: 'انصراف' }).click()
  await firstEditor.fill('ذخیرهٔ نخست در پایگاه داده')
  await expect.poll(async () => {
    const response = await request.get(`http://127.0.0.1:5000/api/documents/${document.id}`, { headers })
    return ((await response.json()).data as { plainText: string }).plainText
  }).toBe('ذخیرهٔ نخست در پایگاه داده')
  // The section listing must reflect the same saved text as the editor, and
  // legacy suggestion endpoints must not modify a separate stale copy.
  const chunkAfterSave = await request.get(`http://127.0.0.1:5000/api/books/${bookId}/chunks`, { headers })
  const currentChunk = ((await chunkAfterSave.json()).data as { id: string; editedText: string }[]).find((item) => item.id === chunks[0]!.id)!
  expect(currentChunk.editedText).toBe('ذخیرهٔ نخست در پایگاه داده')
  for (const decision of ['accept', 'dismiss']) {
    const legacy = await request.post(`http://127.0.0.1:5000/api/books/${bookId}/chunks/${chunks[0]!.id}/suggestions/00000000-0000-0000-0000-000000000001/${decision}`, { headers })
    expect(legacy.status()).toBe(404)
  }
  const afterLegacy = await request.get(`http://127.0.0.1:5000/api/documents/${document.id}`, { headers })
  expect(((await afterLegacy.json()).data as { plainText: string }).plainText).toBe('ذخیرهٔ نخست در پایگاه داده')
  await secondEditor.fill('ویرایش زبانهٔ دوم')
  const conflict = second.getByRole('region', { name: 'حل تعارض ذخیره' })
  await expect(conflict).toBeVisible()
  await conflict.getByRole('button', { name: 'دریافت دوبارهٔ نسخهٔ سرور' }).click()
  await expect(conflict.getByLabel('نسخهٔ سرور')).toHaveValue('ذخیرهٔ نخست در پایگاه داده')
  await expect(conflict.getByLabel('متن محلی این زبانه')).toHaveValue('ویرایش زبانهٔ دوم\n')
  await conflict.getByRole('button', { name: 'ادامه با نسخهٔ سرور و نگه‌داشتن پشتیبان محلی' }).click()

  // Keep the history dialog open in one tab while the other changes the book.
  await first.getByRole('button', { name: 'منوی سند' }).click()
  await first.getByText('تاریخچهٔ نسخه‌ها', { exact: true }).click()
  const history = first.getByRole('dialog', { name: 'تاریخچهٔ نسخه‌ها' })
  await expect(history.locator('ol li button').first()).toBeVisible()
  await history.locator('ol li button').first().click()
  await secondEditor.fill('ذخیرهٔ جدیدتر در زبانهٔ دوم')
  await expect.poll(async () => {
    const response = await request.get(`http://127.0.0.1:5000/api/documents/${document.id}`, { headers })
    return ((await response.json()).data as { plainText: string }).plainText
  }).toBe('ذخیرهٔ جدیدتر در زبانهٔ دوم')
  await history.getByRole('button', { name: 'بازگردانی نسخهٔ انتخابی' }).click()
  const restoreConflict = first.getByRole('region', { name: 'حل تعارض ذخیره' })
  await expect(restoreConflict.getByText('بازگردانی نسخه انجام نشد', { exact: false })).toBeVisible()
  await restoreConflict.getByRole('button', { name: 'دریافت دوبارهٔ نسخهٔ سرور' }).click()
  await expect(restoreConflict.getByLabel('نسخهٔ سرور')).toHaveValue('ذخیرهٔ جدیدتر در زبانهٔ دوم')
  const versionsResponse = await request.get(`http://127.0.0.1:5000/api/documents/${document.id}/versions`, { headers })
  const versions = (await versionsResponse.json()).data as { id: string }[]
  expect(versions.length).toBeGreaterThan(0)
  const restore = await request.post(`http://127.0.0.1:5000/api/documents/${document.id}/versions/${versions[0]!.id}/restore`, { headers, data: { expectedContent: initialContent, expectedRevision: document.contentRevision } })
  expect(restore.status()).toBe(409)
  const final = await request.get(`http://127.0.0.1:5000/api/documents/${document.id}`, { headers })
  expect(((await final.json()).data as { plainText: string }).plainText).toBe('ذخیرهٔ جدیدتر در زبانهٔ دوم')
  // The one-paragraph edit no longer matches the original two paragraph map.
  // The real exporter must refuse rather than emit an incomplete DOCX.
  const exportResponse = await request.get(`http://127.0.0.1:5000/api/books/${bookId}/export`, { headers })
  expect(exportResponse.status()).toBe(409)

  // Simulate a dropped save request against the real service, then reload and recover.
  const documentRoute = `**/api/documents/${document.id}`
  await second.route(documentRoute, async (route) => {
    if (route.request().method() === 'PUT') await route.abort('internetdisconnected')
    else await route.continue()
  })
  await secondEditor.fill('متن نگه‌داشته‌شده هنگام قطعی')
  await expect(second.getByTitle('ذخیره نشد')).toBeVisible()
  await second.unroute(documentRoute)
  await second.reload()
  await expect(second.getByText('پیش‌نویس محلی پیدا شد.', { exact: false })).toBeVisible()
  await second.getByRole('button', { name: 'استفاده از پیش‌نویس انتخاب‌شده' }).click()
  await expect.poll(async () => {
    const response = await request.get(`http://127.0.0.1:5000/api/documents/${document.id}`, { headers })
    return ((await response.json()).data as { plainText: string }).plainText
  }).toBe('متن نگه‌داشته‌شده هنگام قطعی')
})
