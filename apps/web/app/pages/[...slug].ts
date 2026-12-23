import { useHead } from "@hamur/adapter-html"
import type { PageScript } from "@hamur/adapter-html"
import { useContentPage } from "@hamur/content/html"
import { articlePage, readArticle } from "../../lib/article.ts"
import type { Article, DocPage, Variant } from "../../lib/article.ts"
import { drawingOf } from "../../lib/drawing.ts"
import { deployPage, isPreset, presetPage } from "../../lib/pages/deploy.ts"
import { errorListPage, errorPage } from "../../lib/pages/errors.ts"
import { migrationPage } from "../../lib/pages/migration.ts"
import { makeModulePage, moduleListPage, modulePage } from "../../lib/pages/modules.ts"
import { apiPage, functionPage, isFunction, referencePage } from "../../lib/pages/reference.ts"
import { useSocial } from "../../lib/social.ts"
import errorList from "../components/error-list.ts?script"
import hosts from "../components/hosts.ts?script"
import libraryTabs from "../components/library-tabs.ts?script"
import modules from "../components/modules.ts?script"
import seek from "../components/seek.ts?script"
import "../styles/docs.css"

export const meta = { hydrate: "islands", rules: { prerender: true } }

type Kind = (page: DocPage, article: Article) => Variant

const PAGES: Record<string, Kind> = {
  "/api-reference": referencePage,
  "/api-reference/error-codes": errorListPage,
  "/deploy": deployPage,
  "/migration": migrationPage,
  "/module-list": moduleListPage,
  "/modules": makeModulePage,
  "/scripts/registry": () => ({ wide: true }),
}

function kindOf({ path, module, error }: DocPage): Kind {
  if (PAGES[path]) return PAGES[path]
  if (error) return errorPage
  if (module) return modulePage
  if (isPreset(path)) return presetPage
  if (isFunction(path)) return functionPage
  return /^\/api-reference\/(?!.*-details$)/.test(path) ? () => apiPage(path) : () => ({})
}

/** The script of a page, by what its HTML has. */
const SCRIPTS: [mark: string, script: PageScript][] = [
  ['role="tablist"', libraryTabs],
  ["data-seek=", seek],
  ["data-error-search", errorList],
  ["data-host-field", hosts],
  ["data-modules", modules],
]

export default function DocsPage(): string {
  const found = useContentPage("docs")
  if (!found) return ""
  const page = found as unknown as DocPage
  // One picture per error code would be hundreds of them.
  useSocial(
    page.title,
    page.description,
    page.error ? undefined : { path: page.path, drawing: drawingOf(page.path, page.module?.name) },
  )
  const article = readArticle(page)
  const html = articlePage(page, article, kindOf(page)(page, article))
  useHead({ script: SCRIPTS.filter(([mark]) => html.includes(mark)).map(([, script]) => script) })
  return html
}
