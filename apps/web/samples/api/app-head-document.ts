import { createHead } from "hamur/adapter"
import type { HeadDocument } from "hamur/app"

export function startHead(document: HeadDocument) {
  const head = createHead({ document })
  head.push({ htmlAttrs: { lang: "en" } })
  head.apply()
  return head
}
