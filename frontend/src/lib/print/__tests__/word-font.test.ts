import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileFontFamilyForWord, wordFontForStack } from '../word-font'
import { fontStack, systemFontStack } from '../fonts'

const asDataUrl = (bytes: Buffer) => `data:application/octet-stream;base64,${bytes.toString('base64')}`
const ttf = () => readFileSync('../backend/QalamAkhar.Api/Resources/Vazirmatn-Regular.ttf')

test('reads the actual font family, not the filename or generated browser alias', async () => {
  const font = { id: '1', label: 'unrelated-name', family: 'QalamFont-123', dataUrl: asDataUrl(ttf()) }
  assert.equal(await fileFontFamilyForWord(font.dataUrl), 'Vazirmatn')
  assert.equal(await wordFontForStack(fontStack(font.family), [font]), 'Vazirmatn')
  assert.equal(await wordFontForStack(systemFontStack('Arial'), []), 'Arial')
  assert.equal(await wordFontForStack("'Vazirmatn', system-ui, sans-serif", []), undefined)
  await assert.rejects(wordFontForStack(fontStack(font.family), []), /در دسترس نیست/)
  await assert.rejects(fileFontFamilyForWord(asDataUrl(Buffer.alloc(100))), /نام خانواده/)
  await assert.rejects(fileFontFamilyForWord('https://example.test/font.ttf'), /معتبر نیست/)
})

test('reads a WOFF2 name locally and rejects oversized declarations', async () => {
  const require = createRequire(import.meta.url)
  const nextDir = dirname(require.resolve('next/package.json'))
  const bytes = readFileSync(join(nextDir, 'dist/next-devtools/server/font/geist-latin.woff2'))
  assert.match(await fileFontFamilyForWord(asDataUrl(bytes)), /Geist/)
  const tooLarge = Buffer.from(bytes)
  tooLarge.writeUInt32BE(0x7fffffff, 16)
  await assert.rejects(fileFontFamilyForWord(asDataUrl(tooLarge)), /نام خانواده/)
})
