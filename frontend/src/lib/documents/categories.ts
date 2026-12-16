import { Lightbulb, MessageSquare, Sparkles, SpellCheck, type LucideIcon } from 'lucide-react'
import type { CategoryKey, SuggestionCategory } from '@/types/document'

export interface CategoryMeta {
  key: CategoryKey
  category: SuggestionCategory
  label: string
  hint: string
  color: string
  soft: string
  icon: LucideIcon
}

/** ترتیب نمایش دسته‌ها، هم‌راستا با ستون‌های گرامرلی. */
export const CATEGORY_ORDER: CategoryKey[] = ['correctness', 'clarity', 'engagement', 'delivery']

/** فرادادهٔ هر دسته: برچسب فارسی، رنگ و آیکون. */
export const CATEGORY_META: Record<CategoryKey, CategoryMeta> = {
  correctness: {
    key: 'correctness',
    category: 'Correctness',
    label: 'صحت',
    hint: 'املا، نیم‌فاصله و علائم',
    color: 'var(--q-correctness)',
    soft: 'var(--q-correctness-soft)',
    icon: SpellCheck,
  },
  clarity: {
    key: 'clarity',
    category: 'Clarity',
    label: 'وضوح',
    hint: 'جمله‌های روشن و کوتاه',
    color: 'var(--q-clarity)',
    soft: 'var(--q-clarity-soft)',
    icon: Lightbulb,
  },
  engagement: {
    key: 'engagement',
    category: 'Engagement',
    label: 'جذابیت',
    hint: 'فعل‌های قوی و واژه‌های زائد',
    color: 'var(--q-engagement)',
    soft: 'var(--q-engagement-soft)',
    icon: Sparkles,
  },
  delivery: {
    key: 'delivery',
    category: 'Delivery',
    label: 'لحن',
    hint: 'هم‌خوانی با اهداف سند',
    color: 'var(--q-delivery)',
    soft: 'var(--q-delivery-soft)',
    icon: MessageSquare,
  },
}

/** فراوانی هر دسته در فهرست پیشنهادها. */
export function countByCategory<T extends { categoryKey: CategoryKey }>(items: T[]): Record<CategoryKey, number> {
  const result: Record<CategoryKey, number> = {
    correctness: 0,
    clarity: 0,
    engagement: 0,
    delivery: 0,
  }

  for (const item of items) {
    result[item.categoryKey] += 1
  }

  return result
}
