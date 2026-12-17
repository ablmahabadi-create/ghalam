/** کلید کوکی‌های نگهداری نشست. */
export const ACCESS_TOKEN_KEY = 'qa_session'
export const REFRESH_TOKEN_KEY = 'qa_refresh'

/** مسیرهای اصلی سامانه؛ پنل سایت و پنل مدیریت دو ناحیهٔ جدا هستند. */
export const ROUTES = {
  home: '/',
  login: '/login',
  signup: '/signup',
  forgotPassword: '/forgot-password',
  // پنل سایت (ویراستار)
  siteHome: '/library',
  books: '/books',
  // پنل مدیریت
  admin: '/admin',
  adminUsers: '/admin/users',
  adminRoles: '/admin/roles',
  adminMenus: '/admin/menus',
  adminPermissions: '/admin/permissions',
  adminAccount: '/admin/account',
  adminAudit: '/admin/audit',
} as const

/** کلیدهای مجوز سامانه (هم‌راستا با بک‌اند). */
export const PERMISSIONS = {
  siteAccess: 'Site.Access',
  adminAccess: 'Admin.Access',
  usersManage: 'Users.Manage',
  rolesManage: 'Roles.Manage',
  menusManage: 'Menus.Manage',
  auditView: 'Audit.View',
  auditExport: 'Audit.Export',
} as const
