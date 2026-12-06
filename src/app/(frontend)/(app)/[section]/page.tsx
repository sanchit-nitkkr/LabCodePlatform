import { notFound } from 'next/navigation'
import { Placeholder } from '@/components/Placeholder'

const SECTIONS = ['settings', 'help']
export const dynamicParams = false
export function generateStaticParams() { return SECTIONS.map((section) => ({ section })) }
export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params
  if (!SECTIONS.includes(section)) notFound()
  return <Placeholder section={section} />
}
