import { getAdminSession } from '@/lib/getAdminSession';
import { CashbackSettingsClient } from './CashbackSettingsClient';

export default async function AdminCashbackSettingsPage() {
  const session = await getAdminSession();
  const isSuperAdmin = session.authenticated && Boolean(session.staff?.isSuperAdmin);
  return <CashbackSettingsClient isSuperAdmin={isSuperAdmin} />;
}
