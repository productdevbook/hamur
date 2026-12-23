import { useHead } from "@hamur/adapter-html"
import { useContentPage } from "@hamur/content/html"
import { articlePage, drawingOf, readArticle } from "../../lib/article.ts"
import type { Article, DocPage, Variant } from "../../lib/article.ts"
import { deployPage, isPreset, presetPage } from "../../lib/pages/deploy.ts"
import { errorListPage, errorPage } from "../../lib/pages/errors.ts"
import { isMigration, migrationPage } from "../../lib/pages/migration.ts"
import { moduleListPage, modulePage } from "../../lib/pages/modules.ts"
import { apiPage } from "../../lib/pages/reference.ts"
import { startPage } from "../../lib/pages/start.ts"
import { useSocial } from "../../lib/social.ts"
import errorList from "../components/error-list.ts?script"
import libraryTabs from "../components/library-tabs.ts?script"
import listFilter from "../components/list-filter.ts?script"
import rowFilter from "../components/row-filter.ts?script"
import toc from "../components/toc.ts?script"
import tocFilter from "../components/toc-filter.ts?script"
import "../styles/docs.css"

export const meta = { hydrate: "islands", rules: { prerender: true } }

/** Pages of wide tables. */
const WIDE = ["/api-reference", "/scripts/registry"]

function variantOf(page: DocPage, article: Article): Variant {
  const { path } = page
  if (path === "/getting-started") return startPage(page, article)
  if (path === "/deploy") return deployPage(page, article)
  if (isPreset(path)) return presetPage(page, article)
  if (isMigration(path)) return migrationPage(page, article)
  if (page.modulePages) return moduleListPage(page, article)
  if (page.module) return modulePage(page)
  if (WIDE.includes(path)) return { wide: true }
  return /^\/api-reference\/(?!.*-details$)/.test(path) ? apiPage() : {}
}

export default function DocsPage(): string {
  const found = useContentPage("docs")
  if (!found) return ""
  const page = found as unknown as DocPage
  // One picture per error code would be hundreds of them.
  useSocial(page.title, page.description, page.error ? undefined : { path: page.path, drawing: drawingOf(page) })
  const article = readArticle(page)
  if (page.error) return errorPage(page, article)
  if (page.path === "/api-reference/error-codes") {
    useHead({ script: [errorList] })
    return errorListPage(page, article)
  }
  const html = articlePage(page, article, variantOf(page, article))
  useHead({
    script: [
      toc,
      ...(html.includes('role="tablist"') ? [libraryTabs] : []),
      ...(html.includes("data-list-filter") ? [listFilter] : []),
      ...(html.includes("data-row-filter") ? [rowFilter] : []),
      ...(html.includes("data-toc-filter") ? [tocFilter] : []),
    ],
  })
  return html
}
