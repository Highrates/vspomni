import type { ArticleNode } from '@/graphql/queries/articles.service'
import type { CashbackPublicSettings } from '@/api/cashbackApi'
import { extractArticleText, formatArticleDate } from '@/lib/articles'

type Props = {
  article: ArticleNode
  cashbackSettings?: CashbackPublicSettings | null
}

export default function ArticlePageNoscript({
  article,
  cashbackSettings = null,
}: Props) {
  const mainText = extractArticleText(article.osnovnojTekst, 8000)
  const bodyText = extractArticleText(article.content, 8000)
  const date = formatArticleDate(article.publishedAt || article.created)

  return (
    <noscript>
      <article className="max-w-3xl mx-auto px-2 py-6">
        <h1>{article.title}</h1>
        {cashbackSettings?.enabled ? (
          <p>
            Начисление {cashbackSettings.earnPercent}%, списание не больше{' '}
            {cashbackSettings.maxSpendPercent}%, картой не меньше{' '}
            {cashbackSettings.minCardAmountRub} ₽, срок{' '}
            {cashbackSettings.expireDays > 0
              ? `${cashbackSettings.expireDays} дн.`
              : 'без срока'}
            .
          </p>
        ) : null}
        {mainText ? <p>{mainText}</p> : null}
        {bodyText ? <p>{bodyText}</p> : null}
        {date ? <p>{date}</p> : null}
      </article>
    </noscript>
  )
}
