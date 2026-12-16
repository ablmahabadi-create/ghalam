'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-8">
      <Card className="max-w-sm text-center">
        <CardContent className="space-y-4">
          <h1 className="text-2xl font-bold text-red-600">خطا</h1>
          <p className="text-sm text-muted-foreground">مشکلی رخ داد. لطفاً دوباره تلاش کنید.</p>
          <Button onClick={reset} className="w-full">
            تلاش دوباره
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
