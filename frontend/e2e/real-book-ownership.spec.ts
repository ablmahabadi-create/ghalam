import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { test, expect } from '@playwright/test'
import { loginAdmin } from './admin-session'

test.describe.configure({ mode: 'serial' })
test.skip(process.env.REAL_BOOK_API !== '1', 'requires real backend and PostgreSQL')

test('another signed-in user cannot access or modify a private book', async ({ request }) => {
  const api = 'http://127.0.0.1:5000'
  const ownerSession = await loginAdmin(request, api)
  const owner = { Authorization: `Bearer ${ownerSession.accessToken}` }
  const username = `member-${randomUUID()}`
  const created = await request.post(`${api}/api/admin/users`, { headers: owner, data: { username, email: `${username}@example.test`, password: 'Passw0rd!', fullName: 'ویراستار آزمایشی', roleIds: [] } })
  expect(created.ok()).toBeTruthy()
  const memberId = ((await created.json()).data as { id: string }).id
  const memberLogin = await request.post(`${api}/api/auth/login`, { data: { usernameOrEmail: username, password: 'Passw0rd!' } })
  expect(memberLogin.ok()).toBeTruthy()
  const other = { Authorization: `Bearer ${((await memberLogin.json()).data as { accessToken: string }).accessToken}` }
  const file = execFileSync('python3', ['e2e/synthetic_book.py'])
  const uploaded = await request.post(`${api}/api/books/upload`, { headers: owner, multipart: { file: { name: 'private.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: file } } })
  expect(uploaded.ok()).toBeTruthy()
  const bookId = ((await uploaded.json()).data as { id: string }).id
  await expect.poll(async () => {
    const response = await request.get(`${api}/api/books/${bookId}/status`, { headers: owner })
    return ((await response.json()).data as { status: string }).status
  }, { timeout: 30000 }).toBe('Ready')
  const chapterList = await request.get(`${api}/api/books/${bookId}/chapters`, { headers: owner })
  const chapter = ((await chapterList.json()).data as { id: string }[])[0]!
  const detail = await request.get(`${api}/api/books/${bookId}/chapters/${chapter.id}`, { headers: owner })
  expect(detail.ok()).toBeTruthy()
  const initialHtml = ((await detail.json()).data as { currentHtml: string }).currentHtml

  expect((await request.get(`${api}/api/books/${bookId}/status`)).status()).toBe(401)
  const getPaths = [
    `/api/books/${bookId}/status`, `/api/books/${bookId}/chapters`, `/api/books/${bookId}/chapters/${chapter.id}`,
    `/api/books/${bookId}/chapters/${chapter.id}/revisions`, `/api/books/${bookId}/style-guide`,
    `/api/books/${bookId}/export`,
  ]
  for (const path of getPaths) {
    const response = await request.get(`${api}${path}`, { headers: other })
    expect(response.status(), `GET ${path}`).toBe(404)
  }
  expect((await request.put(`${api}/api/books/${bookId}/chapters/${chapter.id}`, { headers: other, data: { html: '<p>تغییر غیرمجاز</p>', expectedRevisionId: null } })).status()).toBe(404)
  expect((await request.post(`${api}/api/books/${bookId}/chapters/${chapter.id}/analyze`, { headers: other })).status()).toBe(404)
  expect((await request.put(`${api}/api/books/${bookId}/style-guide`, { headers: other, data: { virastarEnabled: false, compoundsEnabled: false, protectedTerms: [], expectedRevision: '00000000-0000-0000-0000-000000000000' } })).status()).toBe(404)
  expect((await request.delete(`${api}/api/books/${bookId}`, { headers: other })).status()).toBe(404)
  const after = await request.get(`${api}/api/books/${bookId}/chapters/${chapter.id}`, { headers: owner })
  expect(((await after.json()).data as { currentHtml: string }).currentHtml).toBe(initialHtml)

  // Existing access tokens must not retain removed permissions or work after
  // the account is disabled; no wait for token expiry is necessary.
  expect((await request.get(`${api}/api/books`, { headers: other })).status()).toBe(200)
  const removeRoles = await request.put(`${api}/api/admin/users/${memberId}/roles`, { headers: owner, data: { roleIds: [] } })
  expect(removeRoles.ok()).toBeTruthy()
  expect((await request.get(`${api}/api/books`, { headers: other })).status()).toBe(403)
  const disable = await request.put(`${api}/api/admin/users/${memberId}/status`, { headers: owner, data: { isActive: false } })
  expect(disable.ok()).toBeTruthy()
  expect((await request.get(`${api}/api/auth/me`, { headers: other })).status()).toBe(401)
})
