import { CmsPageEditorClient } from '@/app/(admin)/admin/pages/CmsPageEditorClient';

export default function AdminCashbackRulesPage() {
  return (
    <CmsPageEditorClient
      slug="cashback"
      backHref="/admin/settings/cashback"
      backLabel="← Кэшбэк"
    />
  );
}
