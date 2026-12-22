import { read, useData, type HtmlProps } from "@hamur/adapter-html"
import { getMe, getUser } from "#server"

export const reads = { user: read(getUser), me: read(getMe) }

export default function DefaultLayout({ children }: HtmlProps): string {
  const { user, me } = useData(reads)
  return `<div><p id="layout">${user.runs} ${me.hits}</p>${children}</div>`
}
