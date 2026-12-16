import { redirect } from 'next/navigation'

export default async function BookPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/editor/${encodeURIComponent(id)}`)
}
