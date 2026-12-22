import { getAdminSession } from '@/lib/getAdminSession';
import { CashbackSettingsClient } from './CashbackSettingsClient';

export default async function AdminCashbackSettingsPage() {
  const session = await getAdminSession();
  return (
    <CashbackSettingsClient isSuperAdmin={Boolean(session.staff?.isSuperAdmin)} />
  );
}
