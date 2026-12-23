import { useHead } from "@hamur/adapter-html"
import type { HtmlProps } from "@hamur/adapter-html"
import { ciStrip } from "../../lib/ci.ts"
import { escapeHtml } from "../../lib/html.ts"
import { versionBanner } from "../../lib/majors.ts"
import { docsConfig } from "../../lib/nav.ts"
import { footer, header, menuDialog, searchDialog } from "../../lib/shell.ts"
import "../styles/tokens.css"
import "../styles/ui.css"
import site from "../components/site.ts?script"

export default function DefaultLayout({ route, children }: HtmlProps): string {
  const { docsOlderMajor: older } = docsConfig()
  useHead({ script: [site] })
  return `<div class="ds"><a href="#main" class="ds-skip">Skip to the content</a>
${older ? versionBanner(older, route.path, escapeHtml) : ""}
${header(route.path)}
${children}
${ciStrip()}
${footer()}</div>
${menuDialog(route.path)}
${searchDialog()}`
}
