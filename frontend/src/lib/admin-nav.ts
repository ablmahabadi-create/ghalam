import type { MenuConfig } from '@/config/menu'
import { ADMIN_SIDEBAR } from '@/config/menu'
import { filterMenuByPermissions } from '@/lib/menu'

/** آیتم مسطح صفحهٔ مدیریت برای جست‌وجو. */
export interface AdminNavItem {
  title: string
  path: string
  group?: string
}

/** آیتم مسیر راهنما. */
export interface AdminBreadcrumbItem {
  title: string
  path?: string
}

/** تبدیل منوی درختی به فهرست مسطح صفحات مجاز. */
export function flattenAdminMenu(items: MenuConfig, group?: string): AdminNavItem[] {
  const result: AdminNavItem[] = []
  for (const item of items) {
    if (item.children && item.children.length > 0) {
      result.push(...flattenAdminMenu(item.children, item.title))
      continue
    }
    if (item.path && item.title && !item.disabled) {
      result.push({ title: item.title, path: item.path, group })
    }
  }
  return result
}

/** صفحات مجاز برای جست‌وجو بر اساس مجوزهای کاربر. */
export function getAllowedAdminPages(
  hasPermission: (permission: string) => boolean,
): AdminNavItem[] {
  return flattenAdminMenu(filterMenuByPermissions(ADMIN_SIDEBAR, hasPermission))
}

/** ساخت مسیر راهنما برای مسیر جاری در پنل مدیریت. */
export function getAdminBreadcrumbs(
  pathname: string,
  hasPermission?: (permission: string) => boolean,
): AdminBreadcrumbItem[] {
  const items =
    hasPermission !== undefined
      ? filterMenuByPermissions(ADMIN_SIDEBAR, hasPermission)
      : ADMIN_SIDEBAR

  if (pathname === '/admin') {
    return [{ title: 'پنل مدیریت' }]
  }

  const crumbs: AdminBreadcrumbItem[] = [{ title: 'پنل مدیریت', path: '/admin' }]

  let foundGroup: string | undefined
  let foundTitle: string | undefined

  function walk(nodes: MenuConfig, ancestors: string[]): boolean {
    for (const node of nodes) {
      if (node.path === pathname && node.title) {
        foundTitle = node.title
        foundGroup = ancestors[ancestors.length - 1]
        return true
      }
      if (node.children && node.children.length > 0 && node.title) {
        if (walk(node.children, [...ancestors, node.title])) return true
      }
    }
    return false
  }

  walk(items, [])

  if (foundGroup && foundGroup !== 'پنل مدیریت') {
    crumbs.push({ title: foundGroup })
  }
  if (foundTitle) {
    crumbs.push({ title: foundTitle })
  }

  return crumbs
}
