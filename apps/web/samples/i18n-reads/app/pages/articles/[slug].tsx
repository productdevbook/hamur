import { param, read, useData } from "@hamur/adapter-react"
import { getArticle } from "#server"

export const reads = { article: read(getArticle, { slug: param("slug"), locale: param("locale") }) }

export default function Article() {
  const { article } = useData(reads)
  return <h1>{article.title}</h1>
}
