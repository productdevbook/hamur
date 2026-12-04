import type { PageMeta } from "hamur/app"

export const meta = { head: { htmlAttrs: { lang: "tr" }, title: "Merhaba" } } satisfies PageMeta

export default function Turkish() {
  return <h1>Merhaba</h1>
}
