import { test, expect, type BrowserContext, type Route } from '@playwright/test'

const bookId = '11111111-1111-1111-1111-111111111111'
const chapterId = '22222222-2222-2222-2222-222222222222'
const original = '<p>متن اصلی کتاب</p>'

async function mockBookApi(context: BrowserContext, options: { content?: string } = {}) {
  let content = options.content ?? original
  let revision: string | null = '00000000-0000-0000-0000-000000000001'
  let disconnected = false
  let guide = { virastarEnabled: true, compoundsEnabled: true, protectedTerms: [] as string[], revision: '00000000-0000-0000-0000-000000000000' }
  const positions: { chapterId: string; cursorOffset: number; scrollRatio: number }[] = []
  const plainText = (html: string) => html.replace(/<[^>]*>/g, '')
  const summary = () => ({ id: chapterId, bookId, index: 0, title: 'بخش اول', wordCount: 3, isReviewed: false, processingStatus: 'Ready', currentRevisionId: revision })
  const detail = () => ({
    chapter: summary(),
    originalHtml: original,
    currentHtml: content,
    revisions: [{
      id: revision ?? 'import-revision',
      chapterId,
      html: content,
      plainText: plainText(content),
      createdByUserId: 'u',
      createdAt: '2025-01-01T00:00:00Z',
      reason: 'Save',
      parentRevisionId: null,
    }],
  })
  const ok = (route: Route, data: unknown) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) })
  await context.addCookies([
    { name: 'qa_session', value: 'test-token', url: 'http://127.0.0.1:3000' },
    { name: 'qa_refresh', value: 'test-refresh', url: 'http://127.0.0.1:3000' },
  ])
  await context.route('**/api/**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path === '/api/auth/me') return ok(route, { id: 'u', username: 'editor', email: 'a@example.test', fullName: 'ویراستار', isActive: true, roles: [], permissions: ['Site.Access'], menus: [], adminMenus: [] })
    if (path === `/api/books/${bookId}/status`) return ok(route, { id: bookId, title: 'کتاب آزمون', status: 'Ready', totalChunks: 1, processedChunks: 1, progressPercent: 100, lastEditedChunkIndex: 0, errorMessage: null })
    if (path === `/api/books/${bookId}/chapters` && request.method() === 'GET') return ok(route, [summary()])
    if (path === `/api/books/${bookId}/chapters/${chapterId}/analyze` && request.method() === 'POST') return ok(route, { suggestions: [], currentRevisionId: revision })
    if (path === `/api/books/${bookId}/chapters/${chapterId}` && request.method() === 'GET') return ok(route, detail())
    if (path === `/api/books/${bookId}/chapters/${chapterId}` && request.method() === 'PUT') {
      if (disconnected) return route.abort('internetdisconnected')
      const payload = request.postDataJSON() as { html: string; expectedRevisionId: string | null }
      if (payload.expectedRevisionId !== revision) return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'متن تغییر کرده است.' }) })
      content = payload.html
      revision = crypto.randomUUID()
      return ok(route, detail())
    }
    if (path === `/api/books/${bookId}/chapters/${chapterId}/revisions` && request.method() === 'GET') return ok(route, detail().revisions)
    if (path === `/api/books/${bookId}/style-guide` && request.method() === 'GET') return ok(route, guide)
    if (path === `/api/books/${bookId}/style-guide` && request.method() === 'PUT') {
      const payload = request.postDataJSON() as { virastarEnabled: boolean; compoundsEnabled: boolean; protectedTerms: string[]; expectedRevision: string }
      if (payload.expectedRevision !== guide.revision) return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'شیوه‌نامه تغییر کرده است.' }) })
      guide = { virastarEnabled: payload.virastarEnabled, compoundsEnabled: payload.compoundsEnabled, protectedTerms: payload.protectedTerms, revision: crypto.randomUUID() }
      return ok(route, guide)
    }
    if (path === `/api/books/${bookId}/position` && request.method() === 'PUT') {
      positions.push(request.postDataJSON() as { chapterId: string; cursorOffset: number; scrollRatio: number })
      return ok(route, { id: bookId, title: 'کتاب آزمون', status: 'Ready', totalChunks: 1, processedChunks: 1, progressPercent: 100, lastEditedChunkIndex: 0, errorMessage: null })
    }
    if (path === `/api/books/${bookId}/progress` && request.method() === 'PUT') {
      return ok(route, { id: bookId, title: 'کتاب آزمون', status: 'Ready', totalChunks: 1, processedChunks: 1, progressPercent: 100, lastEditedChunkIndex: 0, errorMessage: null })
    }
    if (path === '/api/books/resume' && request.method() === 'GET') return ok(route, null)
    return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ success: false, message: `unexpected route ${path}` }) })
  })
  return {
    content: () => content,
    disconnect: (value: boolean) => { disconnected = value },
    guide: () => guide,
    positions: () => positions,
  }
}

test('two tabs do not overwrite each other and can compare after conflict', async ({ context }) => {
  const server = await mockBookApi(context)
  const first = await context.newPage()
  const second = await context.newPage()
  await first.goto(`/editor/${bookId}`)
  await second.goto(`/editor/${bookId}`)
  const firstEditor = first.getByRole('textbox', { name: 'متن سند' })
  const secondEditor = second.getByRole('textbox', { name: 'متن سند' })
  await expect(firstEditor).toBeVisible()
  await expect(secondEditor).toBeVisible()
  await firstEditor.fill('نسخهٔ اول')
  await expect.poll(server.content).toBe('<p>نسخهٔ اول</p>')
  await secondEditor.fill('نسخهٔ دوم')
  const conflict = second.getByRole('region', { name: 'حل تعارض ذخیره' })
  await expect(conflict).toBeVisible()
  expect(server.content()).toBe('<p>نسخهٔ اول</p>')
  await conflict.getByRole('button', { name: 'دریافت دوبارهٔ نسخهٔ سرور' }).click()
  await expect(conflict.getByLabel('نسخهٔ سرور')).toHaveValue('نسخهٔ اول')
  await expect(conflict.getByLabel('متن محلی این زبانه')).toHaveValue('نسخهٔ دوم\n')
  await conflict.getByRole('button', { name: 'ادامه با نسخهٔ سرور و نگه‌داشتن پشتیبان محلی' }).click()
  await expect(secondEditor).toHaveText('نسخهٔ اول')
  const localDrafts = await second.evaluate((id) => Object.keys(localStorage).filter((key) => key.startsWith(`qalam:book-draft:${id}`)).map((key) => localStorage.getItem(key)), chapterId)
  expect(localDrafts.some((entry) => entry?.includes('نسخهٔ دوم'))).toBe(true)
})

test('an unsaved offline edit can be recovered after reopening', async ({ context }) => {
  const server = await mockBookApi(context)
  const page = await context.newPage()
  await page.goto(`/editor/${bookId}`)
  const editor = page.getByRole('textbox', { name: 'متن سند' })
  await expect(editor).toBeVisible()
  server.disconnect(true)
  await editor.fill('متن هنگام قطع ارتباط')
  await expect(page.getByTitle('ذخیره نشد')).toBeVisible()
  expect(server.content()).toBe(original)
  server.disconnect(false)
  await page.reload()
  await expect(page.getByText('پیش‌نویس محلی پیدا شد.', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'استفاده از پیش‌نویس انتخاب‌شده' }).click()
  await expect(page.getByRole('textbox', { name: 'متن سند' })).toHaveText('متن هنگام قطع ارتباط')
  await expect.poll(server.content).toBe('<p>متن هنگام قطع ارتباط</p>')
})

test('selected recovery draft can be deleted only after confirmation and stale snapshots are retained', async ({ context }) => {
  const server = await mockBookApi(context)
  const page = await context.newPage()
  await page.goto('/login')
  const keyOne = `qalam:book-draft:${chapterId}:one`
  const keyTwo = `qalam:book-draft:${chapterId}:two`
  await page.evaluate(([one, two]) => {
    localStorage.setItem(one!, JSON.stringify({ base: '<p>متن اصلی کتاب</p>', html: '<p>پیش نویس یک</p>', updatedAt: 20 }))
    localStorage.setItem(two!, JSON.stringify({ base: '<p>متن اصلی کتاب</p>', html: '<p>پیش نویس دو</p>', updatedAt: 10 }))
  }, [keyOne, keyTwo])
  await page.goto(`/editor/${bookId}`)
  const chooser = page.getByLabel('انتخاب پیش‌نویس', { exact: true })
  await expect(chooser).toBeVisible()
  await chooser.selectOption(keyOne)
  const deleteButton = page.getByRole('button', { name: 'حذف پیش‌نویس انتخاب‌شده' })
  page.once('dialog', (dialog) => dialog.dismiss())
  await deleteButton.click()
  expect(await page.evaluate((key) => localStorage.getItem(key), keyOne)).not.toBeNull()

  // A different tab changed this backup since it was displayed.
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({ base: '<p>متن اصلی کتاب</p>', html: '<p>متن جدیدتر</p>', updatedAt: 30 })), keyOne)
  page.once('dialog', (dialog) => dialog.accept())
  await deleteButton.click()
  await expect(page.getByText('پیش‌نویس پس از نمایش تغییر کرده یا دیگر وجود ندارد؛ چیزی حذف نشد. فهرست تازه را بررسی کنید.')).toBeVisible()
  expect(await page.evaluate((key) => localStorage.getItem(key), keyOne)).toContain('متن جدیدتر')
  await expect(page.getByLabel('پیش‌نویس محلی')).toHaveValue('متن جدیدتر\n')

  page.once('dialog', (dialog) => dialog.accept())
  await deleteButton.click()
  expect(await page.evaluate((key) => localStorage.getItem(key), keyOne)).toBeNull()
  expect(await page.evaluate((key) => localStorage.getItem(key), keyTwo)).toContain('پیش نویس دو')
  expect(server.content()).toBe(original)
  await expect(page.getByLabel('پیش‌نویس محلی')).toHaveValue('پیش نویس دو\n')
})

test('draft manager includes backups equal to the server and does not alter server text', async ({ context }) => {
  const server = await mockBookApi(context)
  const page = await context.newPage()
  const key = `qalam:book-draft:${chapterId}:matching`
  await page.goto('/login')
  await page.evaluate(({ key, html }) => localStorage.setItem(key, JSON.stringify({ base: html, html, updatedAt: 10 })), { key, html: original })
  await page.goto(`/editor/${bookId}`)
  await expect(page.getByRole('textbox', { name: 'متن سند' })).toBeVisible()
  await expect(page.getByLabel('انتخاب پیش‌نویس')).not.toBeVisible()
  await page.getByRole('button', { name: 'مدیریت پیش‌نویس‌ها' }).click()
  await expect(page.getByLabel('انتخاب پیش‌نویس')).toHaveValue(key)
  await expect(page.getByLabel('آخرین متن تأییدشدهٔ سرور')).toHaveValue('متن اصلی کتاب\n')
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'حذف پیش‌نویس انتخاب‌شده' }).click()
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBeNull()
  await expect(page.getByLabel('انتخاب پیش‌نویس')).not.toBeVisible()
  await expect(page.getByRole('textbox', { name: 'متن سند' })).toBeEditable()
  expect(server.content()).toBe(original)
})


test('system font reaches the browser print layout and produces PDF without server PDF request', async ({ context }) => {
  await mockBookApi(context)
  const page = await context.newPage()
  await page.addInitScript(() => {
    Object.defineProperty(window, 'queryLocalFonts', { value: async () => [{ family: 'Arial' }], configurable: true })
    window.print = () => { document.documentElement.dataset.printCalled = 'yes' }
  })
  await page.goto(`/editor/${bookId}`)
  await expect(page.getByRole('textbox', { name: 'متن سند' })).toBeVisible()
  await page.getByTitle('پیش‌نمایش چاپ کتاب').click()
  await page.getByRole('tab', { name: 'تایپوگرافی' }).click()
  await page.getByRole('button', { name: 'افزودن فونت' }).click()
  await page.getByLabel('فونت‌های نصب‌شده').selectOption('Arial')
  const flow = page.locator('.q-pp-print-host .q-pp-flow').first()
  await expect(flow).toHaveCSS('--pp-body-font', "\"Arial\", 'Vazirmatn', sans-serif")
  await page.getByTitle('چاپ یا ذخیرهٔ PDF با مرورگر').click()
  await expect(page.locator('html')).toHaveAttribute('data-print-called', 'yes')
  await expect(page.locator('body')).toHaveClass(/q-pp-printing/)
  await page.emulateMedia({ media: 'print' })
  await expect(flow).toBeVisible()
  const pdf = await page.pdf({ printBackground: true, preferCSSPageSize: true })
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')))
  await expect(page.locator('body')).not.toHaveClass(/q-pp-printing/)
})

test('a font file supplies its real family to Word without uploading font bytes', async ({ context }) => {
  await mockBookApi(context)
  let exportUrl = ''
  await context.route(`**/api/books/${bookId}/export**`, async (route) => {
    exportUrl = route.request().url()
    expect(route.request().method()).toBe('GET')
    expect(route.request().postData()).toBeNull()
    await route.fulfill({ status: 200, contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', body: 'mock word file' })
  })
  const page = await context.newPage()
  await page.goto(`/editor/${bookId}`)
  await expect(page.getByRole('textbox', { name: 'متن سند' })).toBeVisible()
  await page.getByTitle('پیش‌نمایش چاپ کتاب').click()
  await page.getByRole('tab', { name: 'تایپوگرافی' }).click()
  await page.locator('#print-panel-typography input[type=file]').setInputFiles('../backend/QalamAkhar.Api/Resources/Vazirmatn-Regular.ttf')
  await page.getByRole('button', { name: 'اعمال فونت' }).click()
  await page.getByRole('button', { name: 'بستن پیش‌نمایش چاپ' }).click()
  await page.getByRole('button', { name: 'منوی سند' }).click()
  const download = page.waitForEvent('download')
  await page.getByText('دانلود کتاب', { exact: true }).click()
  await download
  expect(new URL(exportUrl).searchParams.get('bodyFont')).toBe('Vazirmatn')
  expect(exportUrl).not.toContain('QalamFont')
})

test('a proposal can be excluded for this book only and the exception reaches the server', async ({ context }) => {
  const server = await mockBookApi(context, { content: '<p>ي ك می رود،این متن است!</p>' })
  const page = await context.newPage()
  await page.goto(`/editor/${bookId}`)
  await expect(page.getByRole('textbox', { name: 'متن سند' })).toBeVisible()

  const cards = page.locator('article[aria-busy]')
  await expect(cards.first()).toBeVisible()
  const total = await cards.count()

  // فقط پیشنهادهایی که استثنای عبارت واقعاً آن‌ها را حذف می‌کند دکمهٔ استثنا دارند؛
  // پیشنهادهای نقطه‌گذاری تنها عمداً این دکمه را نشان نمی‌دهند.
  let excluded = false
  for (let index = 0; index < total && !excluded; index += 1) {
    const card = cards.nth(index)
    await card.locator('button[aria-expanded]').click()
    const action = card.getByRole('button', { name: 'این عبارت در این کتاب استثنا شود' })
    if (await action.isVisible()) {
      await action.click()
      excluded = true
    } else {
      await card.locator('button[aria-expanded]').click()
    }
  }
  expect(excluded).toBe(true)

  await expect.poll(() => server.guide().protectedTerms.length).toBe(1)
  expect(server.guide().protectedTerms[0]!.length).toBeGreaterThan(0)
  await expect(page.getByRole('status').filter({ hasText: 'در استثناهای این کتاب ثبت شد' })).toBeVisible()
  await expect.poll(() => server.positions().length).toBeGreaterThan(0)

  // واگردانی از همان اعلان باید استثنا را از سرور هم بردارد.
  await page.getByRole('button', { name: 'واگردانی' }).click()
  await expect.poll(() => server.guide().protectedTerms.length).toBe(0)
  await expect(page.getByRole('status').filter({ hasText: 'در استثناهای این کتاب ثبت شد' })).toBeHidden()
})
