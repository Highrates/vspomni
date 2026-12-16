const V = 'https://vspomni.store',
  Z = 'https://zaziki.ru'
const links = {
  'Диффузор «Холодильник в цветочном»':
    V +
    '/category/diffuzory/diffuzor-dlia-doma-s-palochkami-holodilnik-v-tsvetochnom',
  'Диффузор «Сибирская ель»': V + '/category/diffuzory',
  'Диффузор «Амбра / дубовый мох»':
    V +
    '/category/diffuzory/diffuzor-dlia-doma-s-palochkami-dubovyi-mokh-i-ambra',
  'Саше «Чистый хлопок»': V + '/category/aromasashe/sashe-chistiy-hlopok',
  'Саше «Кашемир и слива»': V + '/category/aromasashe/sashe-kashemir-i-sliva',
  'Парфюм «Морская соль и орхидея»':
    V +
    '/category/iarkaia-i-stilnaia-upakovka/parfium-dlia-interera-morskaia-sol-i-orkhideia',
  'Парфюм «Табак ваниль»':
    V + '/category/iarkaia-i-stilnaia-upakovka/parfium-dlia-doma-tabak-vanil',
  'Парфюм «Храм на Бали»':
    V +
    '/category/iarkaia-i-stilnaia-upakovka/parfium-dlia-interera-khram-na-bali',
  'Набор мельниц Esthete': Z + '/esthetemill',
  'Столовые приборы Invidia': Z + '/invidia-cutlery-smooth',
  'Набор из 3 ножей Esthete': Z + '/set-esthete',
  'Мусат Esthete': Z + '/musat-esthete',
  'Набор из 3 ножей Damascus': Z + '/set-damascus',
  'Мусат Damascus': Z + '/musat-damascus',
}
const sets = [
  {
    name: 'Вкус и аромат',
    price: '',
    image: 'set-1.webp',
    slug: 'zaziki-vspomni-vkus-i-aromat',
    contents: [
      'Диффузор «Холодильник в цветочном»',
      'Диффузор «Сибирская ель»',
      'Набор мельниц Esthete',
    ],
  },
  {
    name: 'Красота повседневного',
    price: '',
    image: 'set-2.webp',
    slug: 'zaziki-vspomni-krasota-povsednevnogo',
    contents: [
      'Диффузор «Холодильник в цветочном»',
      'Диффузор «Сибирская ель»',
      'Парфюм «Морская соль и орхидея»',
      'Столовые приборы Invidia',
    ],
  },
  {
    name: 'Тепло встреч',
    price: '',
    image: 'set-3.webp',
    slug: 'zaziki-vspomni-teplo-vstrech',
    contents: [
      'Диффузор «Амбра / дубовый мох»',
      'Диффузор «Сибирская ель»',
      'Саше «Чистый хлопок»',
      'Парфюм «Табак ваниль»',
      'Набор из 3 ножей Esthete',
      'Мусат Esthete',
    ],
  },
  {
    name: 'Особенное рядом',
    price: '',
    image: 'set-4.webp',
    slug: 'zaziki-vspomni-osobennoe-ryadom',
    contents: [
      'Диффузор «Амбра / дубовый мох»',
      'Диффузор «Сибирская ель»',
      'Саше «Кашемир и слива»',
      'Парфюм «Храм на Бали»',
      'Набор из 3 ножей Damascus',
      'Мусат Damascus',
    ],
  },
]
const grid = document.querySelector('#set-grid'),
  dialog = document.querySelector('#detail')
let detailIndex = 0

function assetUrl(name) {
  return '/vspomnixzaziki/assets/' + name
}

function formatPrice(value) {
  return (
    new Intl.NumberFormat('ru-RU').format(value).replace(/\u00a0/g, ' ') + ' ₽'
  )
}

function catalogPrice(product) {
  const variants = Array.isArray(product && product.variants)
    ? product.variants
    : []
  const variant = variants.find((item) => item.available > 0) || variants[0]
  const price =
    variant && typeof variant.price === 'number'
      ? variant.price
      : product && product.minPrice
  return typeof price === 'number' && Number.isFinite(price) ? price : null
}

function renderSetPrice(index) {
  const set = sets[index]
  const cardPrice = grid.querySelectorAll('.set-card .price')[index]
  if (cardPrice) cardPrice.textContent = set.price
  if (detailIndex === index && dialog.open) {
    document.querySelector('#dialog-price').textContent = set.price
  }
}

async function loadCatalogPrices() {
  await Promise.all(
    sets.map(async (set, index) => {
      try {
        const res = await fetch(
          '/api/v1/catalog/products/' + encodeURIComponent(set.slug),
          { headers: { Accept: 'application/json' } },
        )
        if (!res.ok) return
        const product = await res.json()
        const price = catalogPrice(product)
        if (price == null) return
        set.price = formatPrice(price)
        renderSetPrice(index)
      } catch {
        /* Цена остаётся пустой, пока каталог недоступен. */
      }
    }),
  )
}

function readCart() {
  try {
    const raw = localStorage.getItem('cart-storage')
    if (!raw) return { state: {}, version: 0 }
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return { state: {}, version: 0 }
    if (!parsed.state || typeof parsed.state !== 'object') parsed.state = {}
    if (!Array.isArray(parsed.state.items)) parsed.state.items = []
    return parsed
  } catch {
    return { state: { items: [] }, version: 0 }
  }
}

function cartTotals(state) {
  const items = (state.items || []).filter(
    (item) => item && item.product && typeof item.product.price === 'number',
  )
  const subtotal = items.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0,
  )
  const discount = Number(state.promoItemsDiscount) || 0
  const shipping = Number(state.shippingPrice) || 0
  return {
    items,
    totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
    totalPrice: Math.round((subtotal - discount + shipping) * 100) / 100,
  }
}

function writeSetToCart(product, variant, set) {
  const stored = readCart()
  const state = stored.state
  const items = Array.isArray(state.items) ? state.items.slice() : []
  const id = String(variant.id)
  const available = Math.max(0, Number(variant.available) || 0)
  const maxQty =
    variant.orderMaxQty != null
      ? Math.min(available, Number(variant.orderMaxQty) || available)
      : available
  const index = items.findIndex((item) => item && item.id === id)
  const currentQty = index >= 0 ? Number(items[index].quantity) || 0 : 0
  if (maxQty <= 0 || currentQty + 1 > maxQty) {
    const err = new Error('limit')
    err.code = 'limit'
    throw err
  }
  const image = assetUrl(set.image)
  const weight =
    variant.weightGrams != null && Number(variant.weightGrams) > 0
      ? Number(variant.weightGrams) / 1000
      : undefined
  const productCard = {
    id,
    name: product.name || set.name,
    slug: product.slug || set.slug,
    categorySlug: product.category && product.category.slug,
    size: '',
    thumbnail: image,
    image,
    gallery: [image],
    aromas: [],
    price: Number(variant.price) || 0,
    group: [],
    variantId: id,
    inStock: true,
    quantityAvailable: maxQty,
    quantityLimitPerCustomer: maxQty,
    ...(weight != null ? { weight } : {}),
    ...(variant.lengthMm ? { length: variant.lengthMm } : {}),
    ...(variant.widthMm ? { width: variant.widthMm } : {}),
    ...(variant.heightMm ? { height: variant.heightMm } : {}),
  }
  if (index >= 0) {
    items[index] = {
      ...items[index],
      quantity: currentQty + 1,
      product: { ...items[index].product, ...productCard },
      variantId: id,
    }
  } else {
    items.push({
      id,
      product: productCard,
      quantity: 1,
      size: '',
      variantId: id,
    })
  }
  state.items = items
  const totals = cartTotals(state)
  state.items = totals.items
  state.totalItems = totals.totalItems
  state.totalPrice = totals.totalPrice
  localStorage.setItem(
    'cart-storage',
    JSON.stringify({ state, version: stored.version ?? 0 }),
  )
}

function showBuyError(anchor, message) {
  const host = anchor.closest('.set-info, .dialog-copy') || anchor.parentElement
  let note = host.querySelector('.buy-error')
  if (!note) {
    note = document.createElement('p')
    note.className = 'buy-error'
    note.setAttribute('role', 'status')
    host.append(note)
  }
  note.textContent = message
}

async function addSetToCart(index, button) {
  const set = sets[index]
  if (!set || button.disabled) return
  const label = button.innerHTML
  button.disabled = true
  button.textContent = 'Добавляем…'
  try {
    const res = await fetch(
      '/api/v1/catalog/products/' + encodeURIComponent(set.slug),
      { headers: { Accept: 'application/json' } },
    )
    if (!res.ok) throw new Error('missing')
    const product = await res.json()
    const variants = Array.isArray(product.variants) ? product.variants : []
    const variant = variants.find((item) => item.available > 0) || variants[0]
    if (!variant) throw new Error('missing')
    if (!(variant.available > 0)) {
      const err = new Error('oos')
      err.code = 'oos'
      throw err
    }
    writeSetToCart(product, variant, set)
    location.href = '/cart'
  } catch (err) {
    button.disabled = false
    button.innerHTML = label
    const code = err && err.code
    showBuyError(
      button,
      code === 'oos'
        ? 'Этого набора сейчас нет в наличии'
        : code === 'limit'
          ? 'В корзине уже максимальное количество этого набора'
          : 'Не получилось добавить набор в корзину',
    )
  }
}

sets.forEach((s, i) => {
  const card = document.createElement('article')
  card.className = 'set-card reveal'
  card.innerHTML = `<div class="set-image"><img src="${assetUrl(s.image)}" decoding="async" alt="Набор «${s.name}»"><span class="num">0${i + 1}</span></div><div class="set-info"><small>ZAZIKI × Вспомни.</small><h3>${s.name}</h3><p>${s.contents.join(' · ')}</p><strong class="price">${s.price}</strong><div class="card-actions"><button type="button" aria-label="Посмотреть состав набора ${s.name}">Состав набора</button><button type="button" class="buy" aria-label="Купить набор ${s.name}">Купить</button></div></div>`
  const buttons = card.querySelectorAll('button')
  buttons[0].addEventListener('click', () => showDetail(i))
  buttons[1].addEventListener('click', () => addSetToCart(i, buttons[1]))
  grid.append(card)
})
loadCatalogPrices()
function showDetail(i) {
  const s = sets[i]
  detailIndex = i
  document.querySelector('#dialog-title').textContent = s.name
  document.querySelector('#dialog-price').textContent = s.price
  const photo = document.querySelector('#dialog-image')
  photo.src = assetUrl(s.image)
  photo.alt = 'Набор «' + s.name + '»'
  const list = document.querySelector('#dialog-list')
  list.replaceChildren()
  s.contents.forEach((item) => {
    const li = document.createElement('li'),
      a = document.createElement('a')
    a.textContent = item + ' '
    a.href = links[item] || Z + '/catalog'
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    const arr = document.createElement('span')
    arr.textContent = '↗'
    a.append(arr)
    li.append(a)
    list.append(li)
  })
  const buy = document.querySelector('#dialog-buy')
  buy.disabled = false
  buy.innerHTML = 'Купить <span class="arrow">↗</span>'
  const oldError = dialog.querySelector('.buy-error')
  if (oldError) oldError.remove()
  dialog.showModal()
  document.body.style.overflow = 'hidden'
  document.querySelector('#dialog-close').focus()
}
document.querySelector('#dialog-buy').addEventListener('click', (event) => {
  addSetToCart(detailIndex, event.currentTarget)
})
function closeDetail() {
  dialog.close()
  document.body.style.overflow = ''
}
document.querySelector('#dialog-close').addEventListener('click', closeDetail)
dialog.addEventListener('click', (e) => {
  if (e.target === dialog) closeDetail()
})
dialog.addEventListener('close', () => (document.body.style.overflow = ''))
const menu = document.querySelector('#menu'),
  nav = document.querySelector('#nav')
menu.addEventListener('click', () => {
  const open = nav.classList.toggle('open')
  menu.setAttribute('aria-expanded', String(open))
  menu.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню')
  menu.textContent = open ? '×' : '☰'
})
nav.querySelectorAll('a').forEach((a) =>
  a.addEventListener('click', () => {
    nav.classList.remove('open')
    menu.setAttribute('aria-expanded', 'false')
    menu.setAttribute('aria-label', 'Открыть меню')
    menu.textContent = '☰'
  }),
)
if (
  'IntersectionObserver' in window &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches
) {
  const observer = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('visible')
          observer.unobserve(e.target)
        }
      }),
    { threshold: 0.08 },
  )
  document.querySelectorAll('.reveal').forEach((x) => observer.observe(x))
} else
  document
    .querySelectorAll('.reveal')
    .forEach((x) => x.classList.add('visible'))
let ticking = false
addEventListener(
  'scroll',
  () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight
        document.querySelector('#progress').style.width =
          (max > 0 ? (scrollY / max) * 100 : 0) + '%'
        ticking = false
      })
      ticking = true
    }
  },
  { passive: true },
)
