import { InfoPanel } from '@/components/auth/info-panel'
import { Alert } from '@/components/ui/alert'

export default function SignupPage() {
  return (
    <InfoPanel
      title="ایجاد حساب کاربری"
      description="حساب‌های کاربری توسط مدیر سامانه ایجاد می‌شوند"
    >
      <Alert variant="info">
        ثبت‌نام عمومی در این سامانه ارائه نمی‌شود. برای دریافت دسترسی، با مدیر سامانه تماس
        بگیرید تا حساب کاربری و نقش‌های شما تعیین شود.
      </Alert>
    </InfoPanel>
  )
}
