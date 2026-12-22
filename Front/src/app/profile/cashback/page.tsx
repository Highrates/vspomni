import type { Metadata } from 'next'
import { buildPrivatePageMetadata } from '@/lib/seo/privatePageMetadata'
import CashbackProfileClient from './CashbackProfileClient'

export const metadata: Metadata = buildPrivatePageMetadata(
  'Кэшбэк',
  '/profile/cashback',
)

export default function CashbackProfilePage() {
  return <CashbackProfileClient />
}
