'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useAuth } from '@/hooks/use-auth'
import { apiGet } from '@/lib/api/client'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PERMISSIONS, ROUTES } from '@/lib/constants'
import { Users, Shield, KeyRound, LayoutGrid, ArrowLeft } from 'lucide-react'

/** خانهٔ پنل مدیریت — ناحیهٔ جدا از پنل سایت. */
export default function AdminHomePage() {
  const { user, hasPermission } = useAuth()
  const [dashboard, setDashboard] = useState<any>(null)
  const [trend, setTrend] = useState<any>(null)

  useEffect(() => {
    if (!hasPermission('Admin.Stats.View')) return
    let cancelled = false
    apiGet<any>('/api/admin/dashboard').then((d) => { if (!cancelled) setDashboard(d) }).catch(() => {})
    apiGet<any>('/api/admin/dashboard/trend?days=7').then((d) => { if (!cancelled) setTrend(d) }).catch(() => {})
    return () => { cancelled = true }
  }, [hasPermission])

  const quickLinks = [
    { href: ROUTES.adminUsers, label: 'مدیریت کاربران', permission: PERMISSIONS.usersManage, icon: Users, desc: 'ایجاد، ویرایش و غیرفعال‌سازی حساب‌ها' },
    { href: ROUTES.adminRoles, label: 'نقش‌ها و مجوزها', permission: PERMISSIONS.rolesManage, icon: Shield, desc: 'تعریف نقش و تخصیص مجوز' },
    { href: ROUTES.adminPermissions, label: 'مشاهده مجوزها', permission: PERMISSIONS.rolesManage, icon: KeyRound, desc: 'فهرست کلیدهای دسترسی فعال' },
  ].filter((link) => hasPermission(link.permission))

  const kpis = [
    { label: 'نقش‌های شما', value: user?.roles.length ?? 0, icon: Shield, accent: 'text-primary' },
    { label: 'مجوزهای فعال', value: user?.permissions.length ?? 0, icon: KeyRound, accent: 'text-primary' },
    { label: 'منوهای مدیریت', value: user?.adminMenus.length ?? 0, icon: LayoutGrid, accent: 'text-primary' },
  ]

  return (
    <div className="space-y-8">
      {/* سربرگ */}
      <header className="relative overflow-hidden rounded-2xl border border-border bg-card p-6 sm:p-8">
        <div className="absolute inset-0 opacity-[0.04] [background-image:radial-gradient(circle_at_1px_1px,currentColor_1px,transparent_0)] [background-size:20px_20px]" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-3 py-1 text-xs font-medium text-muted-foreground">
              <LayoutGrid className="size-3.5" />
              ناحیهٔ مدیریت
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              داشبورد مدیریت
            </h1>
            <p className="text-sm text-muted-foreground">
              خوش آمدید{user ? `، ${user.fullName}` : ''} — دسترسی شما بر اساس نقش و مجوزهای پویا تعیین می‌شود.
            </p>
          </div>
          {user?.roles.length ? (
            <div className="flex flex-wrap gap-1.5">
              {user.roles.map((role) => (
                <Badge key={role} variant="primary">
                  {role}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      </header>

      {/* KPI */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((kpi, index) => {
          const Icon = kpi.icon
          return (
            <Card
              key={kpi.label}
              className="group relative overflow-hidden transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg"
              style={{ animationDelay: `${index * 80}ms` }}
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-primary/60 via-primary to-primary/40" />
              <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {kpi.label}
                </CardTitle>
                <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                  <Icon className="size-4" />
                </span>
              </CardHeader>
              <CardContent>
                <p className={`text-4xl font-extrabold tracking-tight ${kpi.accent}`}>
                  {kpi.value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {kpi.label === 'نقش‌های شما'
                    ? 'نقش‌های اختصاص‌یافته'
                    : kpi.label === 'مجوزهای فعال'
                      ? 'کلید دسترسی فعال'
                      : 'آیتم سطح اول ناحیهٔ مدیریت'}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </section>

      {dashboard && (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">کاربران فعال</div><div className="text-2xl font-bold">{dashboard.activeUsers}</div></CardContent></Card>
          <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">کل کتاب‌ها</div><div className="text-2xl font-bold">{dashboard.totalBooks}</div></CardContent></Card>
          <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">پردازش ناموفق</div><div className="text-2xl font-bold">{dashboard.failedProcessing}</div></CardContent></Card>
          <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">کل نسخه‌ها</div><div className="text-2xl font-bold">{dashboard.totalRevisions}</div></CardContent></Card>
        </section>
      )}

      {trend?.points && (
        <Card>
          <CardHeader><CardTitle className="text-sm font-medium">روند ۷ روز اخیر</CardTitle></CardHeader>
          <CardContent className="text-xs">
            <div className="grid grid-cols-3 gap-2 font-semibold"><div>تاریخ</div><div>کتاب</div><div>نسخه</div></div>
            {trend.points.map((p:any) => (
              <div key={p.date} className="grid grid-cols-3 gap-2"><div>{p.date}</div><div>{p.booksCreated}</div><div>{p.revisionsCreated}</div></div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* دسترسی سریع */}
      {quickLinks.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-foreground">دسترسی سریع</h2>
            <span className="text-xs text-muted-foreground">میان‌برهای مدیریت</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickLinks.map((link, index) => {
              const Icon = link.icon
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className="group flex items-center gap-4 rounded-xl border border-border bg-card p-4 text-card-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                  style={{ animationDelay: `${(index + 3) * 80}ms` }}
                >
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform duration-300 group-hover:scale-110">
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {link.label}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{link.desc}</p>
                  </div>
                  <ArrowLeft className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:-translate-x-1" />
                </Link>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
