import './globals.css'
import type { Metadata } from 'next'
import { AuthProvider } from '@/providers/auth-provider'
import { ThemeProvider } from '@/providers/theme-provider'
import { DesignSettingsProvider } from '@/providers/design-settings-provider'

export const metadata: Metadata = {
  title: 'قلم آخر | Qalam Akhar',
  description: 'ویراستار هوشمند متن فارسی: ویرایشگر زنده، پیشنهادهای صحت، وضوح، جذابیت و لحن، و پیش‌نمایش چاپ کتاب.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@100..900&family=Noto+Naskh+Arabic:wght@400..700&family=Amiri:wght@400;700&family=Markazi+Text:wght@400..700&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('qalam-theme')||'system';var d=t==='dark'||(t==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);document.documentElement.style.colorScheme=d?'dark':'light';}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen bg-background font-sans text-foreground antialiased">
        <ThemeProvider>
          <DesignSettingsProvider>
            <AuthProvider>{children}</AuthProvider>
          </DesignSettingsProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
