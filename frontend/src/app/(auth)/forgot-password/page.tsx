import { InfoPanel } from '@/components/auth/info-panel'
import { Alert } from '@/components/ui/alert'

export default function ForgotPasswordPage() {
  return (
    <InfoPanel
      title="بازیابی رمز عبور"
      description="برای بازیابی رمز عبور با مدیر سامانه تماس بگیرید"
    >
      <Alert variant="info">
        بازیابی خودکار رمز عبور از طریق ایمیل در سامانه فعال نیست. مدیر سامانه می‌تواند رمز
        عبور حساب شما را بازنشانی کند.
      </Alert>
    </InfoPanel>
  )
}
