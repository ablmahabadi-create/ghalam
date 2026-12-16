import type { MenuNode } from './menu'

/** کاربر احراز هویت‌شده همراه با نقش‌ها، کلیدهای دسترسی و منوهای مجاز. */
export interface AuthUser {
  id: string
  username: string
  email: string
  fullName: string
  isActive: boolean
  mustChangePassword: boolean
  roles: string[]
  permissions: string[]
  /** منوهای پنل سایت (ویراستار). */
  menus: MenuNode[]
  /** منوهای پنل مدیریت؛ برای کاربران بدون مجوز مدیریت خالی است. */
  adminMenus: MenuNode[]
}

/** پاسخ موفق ورود یا تمدید نشست. */
export interface AuthSession {
  accessToken: string
  refreshToken: string
  expiresAtUtc: string
  user: AuthUser
}

/** اعتبارنامه ورود به سامانه. */
export interface LoginCredentials {
  usernameOrEmail: string
  password: string
}
