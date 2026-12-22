import type { ReactNode } from "react"
import { param, read, useData } from "@hamur/adapter-react"
import { listArticles } from "#server"

export const reads = { articles: read(listArticles, { locale: param("locale") }) }

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  const { articles } = useData(reads)
  return (
    <>
      <aside>{articles.map(({ title }) => title).join(", ")}</aside>
      {children}
    </>
  )
}
