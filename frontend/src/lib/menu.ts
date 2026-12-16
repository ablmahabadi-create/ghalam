import type { MenuConfig, MenuItem } from '@/config/menu'

/** فیلتر منو بر اساس مجوزها و حذف گروه‌های خالی. */
export function filterMenuByPermissions(
  items: MenuConfig,
  hasPermission: (permission: string) => boolean,
): MenuConfig {
  const filtered: MenuConfig = []

  for (const item of items) {
    if (item.requiredPermission && !hasPermission(item.requiredPermission)) {
      continue
    }

    if (item.children) {
      const children = filterMenuByPermissions(item.children, hasPermission)
      if (children.length === 0) continue
      filtered.push({ ...item, children })
    } else {
      filtered.push(item)
    }
  }

  return removeOrphanHeadings(filtered)
}

function removeOrphanHeadings(items: MenuConfig): MenuConfig {
  const result: MenuConfig = []
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index] as MenuItem
    if (item.heading) {
      const next = items[index + 1]
      if (!next || next.heading) continue
    }
    result.push(item)
  }
  return result
}
