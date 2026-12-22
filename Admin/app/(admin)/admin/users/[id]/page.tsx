import { getAdminSession } from '@/lib/getAdminSession';
import { staffCanCashbackFinance } from '@/lib/adminSections';
import { UserDetailClient } from '../UserDetailClient';

export default async function AdminUserDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const session = await getAdminSession();
  const canCashbackFinance =
    session.authenticated && session.staff
      ? staffCanCashbackFinance(session.staff.sections, session.staff.isSuperAdmin)
      : false;

  return (
    <UserDetailClient userId={params.id} canCashbackFinance={canCashbackFinance} />
  );
}
