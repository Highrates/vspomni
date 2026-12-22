/** Публичные CMS-страницы витрины живут на `/article/:slug`. */
export const CMS_STOREFRONT_SLUGS = [
  'privacy',
  'terms',
  'delivery',
  'cashback',
  'about',
] as const;

export function cmsStorefrontPaths(slug?: string): string[] {
  const slugs = slug?.trim()
    ? [slug.trim()]
    : [...CMS_STOREFRONT_SLUGS];
  return slugs.map((item) => `/article/${encodeURIComponent(item)}`);
}

export function cmsStorefrontTags(slug?: string): string[] {
  const trimmed = slug?.trim();
  return trimmed ? ['cms', `cms:${trimmed}`] : ['cms'];
}
