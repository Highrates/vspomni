import { redirect } from 'next/navigation'
import {
  getSingleProduct,
  getProductCategorySlugForRedirect,
} from '@/graphql/queries/product.service'
import type { ProductDetailNode } from '@/graphql/types/product.types'
import { categorySlugRedirectPath } from '@/lib/seo/categorySlugRedirects'
import {
  categoryProductPath,
  isValidSlug,
  productPageCanonicalPath,
} from '@/lib/productPaths'

export type LoadedProductPage = {
  product: ProductDetailNode
  categorySlug: string | null
  canonicalPath: string
}

export async function loadProductPageBySlug(
  productSlug: string,
  expectedCategorySlug?: string,
): Promise<LoadedProductPage | null> {
  if (!isValidSlug(productSlug)) return null

  const product = await getSingleProduct(productSlug)
  if (!product) return null

  const resolvedSlug = product.slug?.trim() || productSlug
  if (!isValidSlug(resolvedSlug)) return null

  const saleorCategorySlug = product.category?.slug?.trim() || null

  // /category/{cat}/{slug} — canonical и JSON-LD всегда на текущий URL (не на «основную» категорию Saleor)
  if (expectedCategorySlug) {
    if (!isValidSlug(expectedCategorySlug)) return null

    const legacyRedirect = categorySlugRedirectPath(
      expectedCategorySlug,
      resolvedSlug,
    )
    if (legacyRedirect) redirect(legacyRedirect)

    const canonicalPath = categoryProductPath(
      expectedCategorySlug,
      resolvedSlug,
    )
    if (!canonicalPath) return null
    return {
      product,
      categorySlug: expectedCategorySlug,
      canonicalPath: productPageCanonicalPath(product, canonicalPath),
    }
  }

  const redirectSlug = await getProductCategorySlugForRedirect(productSlug)
  if (redirectSlug) {
    const redirectPath = categoryProductPath(redirectSlug, resolvedSlug)
    if (redirectPath) redirect(redirectPath)
  }

  const categorySlug = saleorCategorySlug || null
  const canonicalPath = categorySlug
    ? categoryProductPath(categorySlug, resolvedSlug)
    : `/product/${encodeURIComponent(resolvedSlug)}`

  if (!canonicalPath) return null

  return {
    product,
    categorySlug,
    canonicalPath: productPageCanonicalPath(product, canonicalPath),
  }
}
