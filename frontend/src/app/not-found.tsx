import Link from 'next/link'
import { Card, CardContent } from '@/components/ui/card'

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center p-8">
      <Card className="max-w-sm text-center">
        <CardContent className="space-y-4">
          <h1 className="text-2xl font-bold text-foreground">صفحه یافت نشد</h1>
          <p className="text-sm text-muted-foreground">صفحه درخواستی وجود ندارد یا جابه‌جا شده است.</p>
          <Link
            href="/"
            className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-primary text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
          >
            بازگشت به خانه
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
