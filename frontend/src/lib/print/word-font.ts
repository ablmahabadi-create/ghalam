import { fontStack, systemFamilyFromStack, validSystemFontFamily, type StoredFont } from './fonts'

const MAX_FONT_BYTES = 10 * 1024 * 1024
const MAX_SFNT_BYTES = 32 * 1024 * 1024

/** Read only metadata, entirely in the browser. Font bytes never leave the device. */
export async function fileFontFamilyForWord(dataUrl: string): Promise<string> {
  const match = /^data:[^,]*;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)
  if (!match || !match[1] || match[1].length > Math.ceil(MAX_FONT_BYTES / 3) * 4) throw new Error('فایل فونت برای شناسایی نام معتبر نیست یا بیش از ۱۰ مگابایت است.')
  try {
    const binary = atob(match[1])
    if (binary.length < 20 || binary.length > MAX_FONT_BYTES) throw new Error('invalid length')
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const tag = String.fromCharCode(...bytes.subarray(0, 4))
    // WOFF and WOFF2 declare their decompressed sfnt length at byte 16.
    if ((tag === 'wOFF' || tag === 'wOF2') && new DataView(bytes.buffer).getUint32(16) > MAX_SFNT_BYTES) throw new Error('expanded font too large')
    const { create } = await import('fontkit')
    // fontkit accepts Uint8Array in the browser, although its TypeScript types require Buffer.
    const font = create(bytes as unknown as Buffer)
    if ('fonts' in font) throw new Error('font collections are ambiguous')
    const name: unknown = font.familyName
    if (!validSystemFontFamily(name)) throw new Error('invalid family')
    return name
  } catch {
    throw new Error('نام خانوادهٔ فونت از این فایل خوانده نشد. فایل سالم TTF، OTF، WOFF یا WOFF2 را دوباره انتخاب کنید یا فونت نصب‌شدهٔ سیستم را برگزینید.')
  }
}

/** Never silently substitute the publisher font when a file font cannot be resolved. */
export async function wordFontForStack(stack: string, fonts: StoredFont[]): Promise<string | undefined> {
  const system = systemFamilyFromStack(stack)
  if (system) return system
  const font = fonts.find((item) => fontStack(item.family) === stack)
  if (font) return fileFontFamilyForWord(font.dataUrl)
  if (stack.startsWith("'QalamFont-")) throw new Error('فایل فونت انتخاب‌شده در حافظهٔ مرورگر در دسترس نیست. فونت را دوباره اضافه کنید و پس از اطمینان از فضای ذخیره‌سازی دوباره خروجی بگیرید.')
  return undefined
}
