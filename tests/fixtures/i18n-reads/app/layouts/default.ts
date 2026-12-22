import { param, read, useData, type HtmlProps } from "@hamur/adapter-html"
import { getMenu } from "#server"

export const reads = { menu: read(getMenu, { locale: param("locale") }) }

export default function DefaultLayout({ children }: HtmlProps): string {
  return `<div><header>Layout: ${useData(reads).menu.title}</header>${children}</div>`
}
