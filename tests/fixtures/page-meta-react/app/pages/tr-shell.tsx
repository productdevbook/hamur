import type { PageMeta } from "hamur/app"

export const meta = { ssr: false, head: { htmlAttrs: { lang: "tr" }, title: "Kabuk" } } satisfies PageMeta

export default function TurkishShell() {
  return <h1>Kabuk</h1>
}
