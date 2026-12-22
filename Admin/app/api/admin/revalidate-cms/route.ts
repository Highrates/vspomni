import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import {
  cmsStorefrontPaths,
  cmsStorefrontTags,
} from '@/lib/cmsStorefrontPaths';
import { requireAdminSection } from '@/lib/requireAdminSection';
import { revalidateStorefront } from '@/lib/revalidateStorefront';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  let slug: string | undefined;
  try {
    const body = (await req.json()) as { slug?: string };
    if (typeof body?.slug === 'string' && body.slug.trim()) {
      slug = body.slug.trim();
    }
  } catch {
    /* empty body ok */
  }

  const blogGate = await requireAdminSection('blog');
  const settingsGate =
    slug === 'cashback' && !blogGate.ok
      ? await requireAdminSection('settings')
      : null;
  if (!blogGate.ok && !settingsGate?.ok) {
    return settingsGate?.response ?? blogGate.response;
  }

  const paths = cmsStorefrontPaths(slug);
  const tags = cmsStorefrontTags(slug);

  revalidateTag('cms');
  for (const path of paths) {
    revalidatePath(path);
  }
  if (slug) revalidateTag(`cms:${slug}`);

  const storefront = await revalidateStorefront({ paths, tags });

  return NextResponse.json({ revalidated: true, storefront, paths });
}
