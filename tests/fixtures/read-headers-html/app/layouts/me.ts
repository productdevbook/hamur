import { read, useData, type HtmlProps } from "@hamur/adapter-html"
import { getMe } from "#server"

export const reads = { me: read(getMe) }

export default function MeLayout({ children }: HtmlProps): string {
  return `<div><header>Signed in as ${useData(reads).me.user}</header>${children}</div>`
}
