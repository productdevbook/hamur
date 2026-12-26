import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { diagnostic } from "../../shared/diagnostics/index.ts"
import type { AddFinding } from "./index.ts"
import { decode, type Page } from "./scan.ts"

const normalize = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path)

/** The paths the sitemaps of `publicDir` list below `baseURL`, without it, as a page's path is. */
async function sitemapPaths(publicDir: string, baseURL: string): Promise<Set<string>> {
  const base = baseURL.replace(/\/+$/, "")
  const paths = new Set<string>()
  for (const name of await readdir(publicDir)) {
    if (!/^sitemap.*\.xml$/.test(name)) continue
    const xml = await Bun.file(join(publicDir, name)).text()
    for (const [, loc] of xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)) {
      try {
        const { pathname } = new URL(decode(loc!), "http://x")
        if (pathname === base || pathname.startsWith(`${base}/`))
          paths.add(normalize(pathname.slice(base.length) || "/"))
      } catch {}
    }
  }
  return paths
}

/** The findings of the `seo` rules over the pages in path order. */
export async function seoFindings(pages: Page[], publicDir: string, baseURL: string, add: AddFinding): Promise<void> {
  const listed = await sitemapPaths(publicDir, baseURL).catch(() => new Set<string>())
  for (const page of pages) {
    const { path } = page
    if (page.title === "") add("title-missing", "HAMUR_W0240", path, diagnostic("HAMUR_W0240", { path }))
    if (!page.description) add("description-missing", "HAMUR_W0241", path, diagnostic("HAMUR_W0241", { path }))
    else {
      const length = [...page.description].length
      if (length < 50 || length > 160)
        add("description-length", "HAMUR_W0244", path, diagnostic("HAMUR_W0244", { path, n: length }))
    }
    if (!page.lang) add("lang-missing", "HAMUR_W0245", path, diagnostic("HAMUR_W0245", { path }))
    if (!page.canonical) add("canonical-missing", "HAMUR_W0246", path, diagnostic("HAMUR_W0246", { path }))
    for (const src of new Set(page.missingAlt))
      add("img-alt-missing", "HAMUR_W0247", path, diagnostic("HAMUR_W0247", { path, src }))
    if (page.h1 !== 1) add("h1-count", "HAMUR_W0248", path, diagnostic("HAMUR_W0248", { path, n: page.h1 }))
    if (page.noindex && listed.has(normalize(path)))
      add("noindex-in-sitemap", "HAMUR_W0249", path, diagnostic("HAMUR_W0249", { path }))
  }
  for (const [title, paths] of shared(pages, (page) => page.title))
    add("title-duplicate", "HAMUR_W0242", paths[0]!, diagnostic("HAMUR_W0242", { title, paths: paths.join(", ") }))
  for (const [description, paths] of shared(pages, (page) => page.description ?? ""))
    add(
      "description-duplicate",
      "HAMUR_W0243",
      paths[0]!,
      diagnostic("HAMUR_W0243", { description, paths: paths.join(", ") }),
    )
}

/** Each value more than one page has, with the paths of those pages. */
function shared(pages: Page[], read: (page: Page) => string): Array<[string, string[]]> {
  const groups = new Map<string, string[]>()
  for (const page of pages) {
    const value = read(page)
    if (value !== "") groups.set(value, [...(groups.get(value) ?? []), page.path])
  }
  return [...groups].filter(([, paths]) => paths.length > 1)
}
