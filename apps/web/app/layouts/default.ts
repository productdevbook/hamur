import { island, useHead } from "@hamur/adapter-html"
import type { HtmlProps } from "@hamur/adapter-html"
import { escapeHtml } from "../../lib/html.ts"
import { versionBanner } from "../../lib/majors.ts"
import { docsConfig, sectionLinks } from "../../lib/nav.ts"
import { footer, header, menus, searchDialog } from "../../lib/shell.ts"
import "../styles/tokens.css"
import "../styles/base.css"
import "../styles/head.css"
import copy from "../components/copy.ts?script"
import menuScript from "../components/menus.ts?script"
import themeToggle from "../components/theme-toggle.ts?script"
import Search from "../islands/Search.ts"

export default function DefaultLayout({ route, children }: HtmlProps): string {
  const { docsOlderMajor: older } = docsConfig()
  useHead({ script: [themeToggle, menuScript, copy] })
  const sections = sectionLinks(route.path)
  return `<a href="#main" class="skip">Skip to content</a>
${older ? versionBanner(older, route.path, escapeHtml) : ""}
${header(sections)}
${children}
${footer()}
${menus(sections)}
${searchDialog()}
${island(Search)}`
}
