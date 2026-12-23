import { param, read, useData, useHead } from "@hamur/adapter-html"
import { getArticle } from "#server"

export const reads = { article: read(getArticle, { slug: param("slug") }) }

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Post(): string {
  const { article } = useData(reads)
  useHead({ title: article.title })
  return `<main>
  <h1>${escape(article.title)}</h1>
  <p>Read at ${escape(article.readAt)}</p>
</main>`
}
