import { ContentRenderer, useContentPage } from "@hamur/content/html"
import { moduleList } from "../../lib/module-list.ts"
import { withPresetTier } from "../../lib/preset-tiers.ts"
import { footer, rail, tocOf } from "../../lib/shell.ts"
import { useSocial } from "../../lib/social.ts"

export const meta = { rules: { prerender: true } }

export default function DocPage(): string {
  const page = useContentPage("docs")
  if (!page) return ""
  useSocial(page.title, page.description)
  const html = withPresetTier(ContentRenderer({ value: page }), page.path)
  return `<main id="main" tabindex="-1" class="ds-main"><article class="ds-prose">${html}${page.path === "/module-list" ? moduleList() : ""}</article>${footer()}</main>${rail(tocOf(html))}`
}
