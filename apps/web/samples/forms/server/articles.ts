import { createError } from "hamur/app"
import { defineHandler, std } from "hamur/server"

const ARTICLES = [
  { slug: "hello", locale: "en", title: "Hello" },
  { slug: "hello", locale: "fr", title: "Bonjour" },
]

const inLocale = std.object({ locale: std.string() })

export const listArticles = defineHandler({
  method: "GET",
  input: inLocale,
  handler: ({ locale }) => ARTICLES.filter((article) => article.locale === locale),
})

export const getArticle = defineHandler({
  method: "GET",
  input: std.object({ slug: std.string(), locale: std.string() }),
  handler({ slug, locale }) {
    const article = ARTICLES.find((item) => item.slug === slug && item.locale === locale)
    if (!article) throw createError({ status: 404, message: "No such article" })
    return article
  },
})
