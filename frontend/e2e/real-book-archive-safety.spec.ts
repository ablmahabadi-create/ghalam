import { execFileSync } from 'node:child_process'
import { test, expect } from '@playwright/test'
import { loginAdmin } from './admin-session'

test.skip(process.env.REAL_BOOK_API !== '1', 'requires real backend and PostgreSQL')

test('oversized expanded Word entry fails in the worker and cannot be exported', async ({ request }) => {
  const api = 'http://127.0.0.1:5000'
  const session = await loginAdmin(request, api)
  const headers = { Authorization: `Bearer ${session.accessToken}` }
  // Synthetic ZIP: small on disk but with a 64 MiB + 1 byte entry.
  const archive = execFileSync('python3', ['-c', `
import io, sys, zipfile
out = io.BytesIO()
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
    with z.open('word/document.xml', 'w') as part:
        for _ in range(1024): part.write(b'0' * 65536)
        part.write(b'0')
sys.stdout.buffer.write(out.getvalue())
`])
  expect(archive.length).toBeLessThan(2 * 1024 * 1024)
  const upload = await request.post(`${api}/api/books/upload`, { headers, multipart: { file: { name: 'unsafe.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: archive } } })
  expect(upload.ok()).toBeTruthy()
  const bookId = ((await upload.json()).data as { id: string }).id
  await expect.poll(async () => {
    const response = await request.get(`${api}/api/books/${bookId}/status`, { headers })
    return ((await response.json()).data as { status: string }).status
  }, { timeout: 30000 }).toBe('Failed')
  const status = await request.get(`${api}/api/books/${bookId}/status`, { headers })
  expect(((await status.json()).data as { errorMessage: string }).errorMessage).toContain('حد مجاز')
  const chunks = await request.get(`${api}/api/books/${bookId}/chunks`, { headers })
  expect(((await chunks.json()).data as unknown[]).length).toBe(0)
  const output = await request.get(`${api}/api/books/${bookId}/export`, { headers })
  expect(output.status()).toBe(400)
  expect(((await output.json()) as { errors: string[] }).errors.join(' ')).toContain('حد مجاز')
})
