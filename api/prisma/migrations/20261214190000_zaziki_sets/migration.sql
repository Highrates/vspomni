-- Подарочные наборы ZAZIKI × Вспомни для страницы /vspomnixzaziki.
-- Стартовый остаток 10 шт. на набор: без остатка корзина снимает позицию.
-- Вес и габариты — оценка упаковки, их можно поправить в карточке варианта.

INSERT INTO "Category" ("id", "slug", "name", "coverImageUrl", "sortOrder", "createdAt", "updatedAt")
SELECT
  'zaziki_cat_vspomnixzaziki',
  'vspomnixzaziki',
  'ZAZIKI × Вспомни',
  '/vspomnixzaziki/assets/set-1.webp',
  999,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "Category" WHERE "slug" = 'vspomnixzaziki'
);

INSERT INTO "Product" (
  "id",
  "slug",
  "name",
  "shortDescription",
  "pageShortDescriptionHtml",
  "descriptionHtml",
  "compositionHtml",
  "categoryId",
  "active",
  "excludeFromCatalog",
  "metaTitle",
  "metaDescription",
  "ogImageUrl",
  "canonicalPath",
  "seoNoIndex",
  "badgeLabel",
  "createdAt",
  "updatedAt"
)
SELECT
  v.id,
  v.slug,
  v.name,
  v.short_description,
  v.short_html,
  v.description_html,
  v.composition_html,
  c.id,
  true,
  false,
  v.name,
  v.short_description,
  v.image_url,
  '/vspomnixzaziki',
  true,
  'ZAZIKI',
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "Category" c
CROSS JOIN (
  VALUES
    (
      'zaziki_set_1',
      'zaziki-vspomni-vkus-i-aromat',
      'ZAZIKI × Вспомни. Вкус и аромат',
      'Диффузор «Холодильник в цветочном», диффузор «Сибирская ель», набор мельниц Esthete.',
      '<p>Диффузор «Холодильник в цветочном», диффузор «Сибирская ель», набор мельниц Esthete.</p>',
      '<p>Подарочный набор ZAZIKI × Вспомни «Вкус и аромат».</p>',
      '<ul><li>Диффузор «Холодильник в цветочном»</li><li>Диффузор «Сибирская ель»</li><li>Набор мельниц Esthete</li></ul>',
      '/vspomnixzaziki/assets/set-1.webp'
    ),
    (
      'zaziki_set_2',
      'zaziki-vspomni-krasota-povsednevnogo',
      'ZAZIKI × Вспомни. Красота повседневного',
      'Диффузор «Холодильник в цветочном», диффузор «Сибирская ель», парфюм «Морская соль и орхидея», столовые приборы Invidia.',
      '<p>Диффузор «Холодильник в цветочном», диффузор «Сибирская ель», парфюм «Морская соль и орхидея», столовые приборы Invidia.</p>',
      '<p>Подарочный набор ZAZIKI × Вспомни «Красота повседневного».</p>',
      '<ul><li>Диффузор «Холодильник в цветочном»</li><li>Диффузор «Сибирская ель»</li><li>Парфюм «Морская соль и орхидея»</li><li>Столовые приборы Invidia</li></ul>',
      '/vspomnixzaziki/assets/set-2.webp'
    ),
    (
      'zaziki_set_3',
      'zaziki-vspomni-teplo-vstrech',
      'ZAZIKI × Вспомни. Тепло встреч',
      'Диффузор «Амбра / дубовый мох», диффузор «Сибирская ель», саше «Чистый хлопок», парфюм «Табак ваниль», набор из 3 ножей Esthete, мусат Esthete.',
      '<p>Диффузор «Амбра / дубовый мох», диффузор «Сибирская ель», саше «Чистый хлопок», парфюм «Табак ваниль», набор из 3 ножей Esthete, мусат Esthete.</p>',
      '<p>Подарочный набор ZAZIKI × Вспомни «Тепло встреч».</p>',
      '<ul><li>Диффузор «Амбра / дубовый мох»</li><li>Диффузор «Сибирская ель»</li><li>Саше «Чистый хлопок»</li><li>Парфюм «Табак ваниль»</li><li>Набор из 3 ножей Esthete</li><li>Мусат Esthete</li></ul>',
      '/vspomnixzaziki/assets/set-3.webp'
    ),
    (
      'zaziki_set_4',
      'zaziki-vspomni-osobennoe-ryadom',
      'ZAZIKI × Вспомни. Особенное рядом',
      'Диффузор «Амбра / дубовый мох», диффузор «Сибирская ель», саше «Кашемир и слива», парфюм «Храм на Бали», набор из 3 ножей Damascus, мусат Damascus.',
      '<p>Диффузор «Амбра / дубовый мох», диффузор «Сибирская ель», саше «Кашемир и слива», парфюм «Храм на Бали», набор из 3 ножей Damascus, мусат Damascus.</p>',
      '<p>Подарочный набор ZAZIKI × Вспомни «Особенное рядом».</p>',
      '<ul><li>Диффузор «Амбра / дубовый мох»</li><li>Диффузор «Сибирская ель»</li><li>Саше «Кашемир и слива»</li><li>Парфюм «Храм на Бали»</li><li>Набор из 3 ножей Damascus</li><li>Мусат Damascus</li></ul>',
      '/vspomnixzaziki/assets/set-4.webp'
    )
) AS v(id, slug, name, short_description, short_html, description_html, composition_html, image_url)
WHERE c.slug = 'vspomnixzaziki'
  AND NOT EXISTS (SELECT 1 FROM "Product" p WHERE p.slug = v.slug);

INSERT INTO "ProductVariant" (
  "id",
  "productId",
  "name",
  "slug",
  "sku",
  "price",
  "weightGrams",
  "lengthMm",
  "widthMm",
  "heightMm",
  "stock",
  "active",
  "createdAt",
  "updatedAt"
)
SELECT
  v.variant_id,
  p.id,
  'Набор',
  'nabor',
  v.sku,
  v.price,
  v.weight_grams,
  v.length_mm,
  v.width_mm,
  v.height_mm,
  10,
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM (
  VALUES
    ('zaziki_set_1_variant', 'zaziki-vspomni-vkus-i-aromat', 'VSP-ZAZIKI-SET-1', 8000, 2500, 350, 250, 180),
    ('zaziki_set_2_variant', 'zaziki-vspomni-krasota-povsednevnogo', 'VSP-ZAZIKI-SET-2', 15000, 4000, 400, 300, 200),
    ('zaziki_set_3_variant', 'zaziki-vspomni-teplo-vstrech', 'VSP-ZAZIKI-SET-3', 18000, 4500, 450, 320, 220),
    ('zaziki_set_4_variant', 'zaziki-vspomni-osobennoe-ryadom', 'VSP-ZAZIKI-SET-4', 22000, 5000, 450, 320, 220)
) AS v(variant_id, product_slug, sku, price, weight_grams, length_mm, width_mm, height_mm)
JOIN "Product" p ON p.slug = v.product_slug
WHERE NOT EXISTS (
  SELECT 1 FROM "ProductVariant" existing WHERE existing."productId" = p.id
)
AND NOT EXISTS (
  SELECT 1 FROM "ProductVariant" existing WHERE existing.sku = v.sku
);

INSERT INTO "ProductImage" ("id", "productId", "url", "mediaType", "sortOrder", "createdAt")
SELECT
  v.image_id,
  p.id,
  v.image_url,
  'image',
  0,
  CURRENT_TIMESTAMP
FROM (
  VALUES
    ('zaziki_set_1_image', 'zaziki-vspomni-vkus-i-aromat', '/vspomnixzaziki/assets/set-1.webp'),
    ('zaziki_set_2_image', 'zaziki-vspomni-krasota-povsednevnogo', '/vspomnixzaziki/assets/set-2.webp'),
    ('zaziki_set_3_image', 'zaziki-vspomni-teplo-vstrech', '/vspomnixzaziki/assets/set-3.webp'),
    ('zaziki_set_4_image', 'zaziki-vspomni-osobennoe-ryadom', '/vspomnixzaziki/assets/set-4.webp')
) AS v(image_id, product_slug, image_url)
JOIN "Product" p ON p.slug = v.product_slug
WHERE NOT EXISTS (
  SELECT 1 FROM "ProductImage" img WHERE img."productId" = p.id
);

INSERT INTO "ProductVariantImage" ("id", "variantId", "productImageId", "sortOrder")
SELECT
  v.link_id,
  variant.id,
  image.id,
  0
FROM (
  VALUES
    ('zaziki_set_1_gallery', 'zaziki-vspomni-vkus-i-aromat'),
    ('zaziki_set_2_gallery', 'zaziki-vspomni-krasota-povsednevnogo'),
    ('zaziki_set_3_gallery', 'zaziki-vspomni-teplo-vstrech'),
    ('zaziki_set_4_gallery', 'zaziki-vspomni-osobennoe-ryadom')
) AS v(link_id, product_slug)
JOIN "Product" p ON p.slug = v.product_slug
JOIN "ProductVariant" variant ON variant."productId" = p.id AND variant.slug = 'nabor'
JOIN "ProductImage" image ON image."productId" = p.id AND image."sortOrder" = 0
WHERE NOT EXISTS (
  SELECT 1 FROM "ProductVariantImage" link
  WHERE link."variantId" = variant.id AND link."productImageId" = image.id
);
