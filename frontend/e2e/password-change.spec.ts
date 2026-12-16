import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'

test.skip(process.env.RUN_PASSWORD_CHANGE_TEST !== '1', 'run as the initial seeded-admin flow')

test('initial admin must change the password and session tokens remain HttpOnly', async ({ page }) => {
  const password = process.env.ADMIN_SEED_PASSWORD
  if (!password) throw new Error('ADMIN_SEED_PASSWORD must be set for this test')

  await page.goto('/login')
  await page.getByLabel('نام کاربری یا ایمیل').fill('admin')
  await page.getByLabel('رمز عبور').fill(password)
  await page.getByRole('button', { name: 'ورود به سامانه' }).click()
  await expect(page).toHaveURL(/\/settings\/password$/)

  const sessionCookies = await page.context().cookies()
  for (const name of ['qa_session', 'qa_refresh']) {
    const cookie = sessionCookies.find((item) => item.name === name)
    expect(cookie?.httpOnly).toBe(true)
    expect(cookie?.secure).toBe(true)
    expect(cookie?.sameSite).toBe('Strict')
  }

  const cookieText = await page.evaluate(() => document.cookie)
  expect(cookieText).not.toContain('qa_session')
  expect(cookieText).not.toContain('qa_refresh')

  await page.getByLabel('رمز فعلی').fill(password)
  const newPassword = `${password}Changed!42`
  await page.getByLabel('رمز جدید', { exact: true }).fill(newPassword)
  await page.getByLabel('تکرار رمز جدید').fill(newPassword)
  await page.getByRole('button', { name: 'ثبت رمز جدید' }).click()
  await expect(page).toHaveURL('http://127.0.0.1:3000/')
  const passwordFile = process.env.ADMIN_SEED_PASSWORD_FILE
  if (!passwordFile) throw new Error('ADMIN_SEED_PASSWORD_FILE must be set for the password-change test')
  writeFileSync(passwordFile, newPassword, { mode: 0o600 })

  await page.goto('/settings/password')
  await page.getByRole('button', { name: 'خروج' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('نام کاربری یا ایمیل').fill('admin')
  await page.getByLabel('رمز عبور').fill(newPassword)
  await page.getByRole('button', { name: 'ورود به سامانه' }).click()
  await expect(page).toHaveURL('http://127.0.0.1:3000/')
})
