import { existsSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { docsEntries } from "../apps/web/build/docs-loader.ts"
import { publishedId } from "../apps/web/lib/heading-id.ts"
import { parseMarkdown } from "../packages/hamur/src/markdown/index.ts"
import { exitOnRootProblems, rootProblems } from "./lib/roots.ts"

export interface Violation {
  file: string
  line: number
  link: string
}

const SITE = "apps/web"
export const missingRoots = (root: string): string[] =>
  rootProblems("check-links.ts", root, [[SITE, "content/**/*.md"]])

const FENCE = /^ {0,3}(`{3,}|~{3,})/
const SCHEME = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i
const INLINE_CODE = /(`+)[^`]+?\1(?!`)/g
const LINK = /\]\(\s*(<[^>]*>|[^\s)]*)/g

/** The links of one Markdown source with their lines; fenced code and inline code are skipped. */
export function linksOf(source: string): Array<{ line: number; link: string }> {
  const found: Array<{ line: number; link: string }> = []
  let fence: string | undefined
  source.split("\n").forEach((text, index) => {
    const mark = FENCE.exec(text)?.[1]
    if (fence !== undefined) {
      if (mark !== undefined && mark[0] === fence[0] && mark.length >= fence.length && text.trim() === mark)
        fence = undefined
      return
    }
    if (mark !== undefined) {
      fence = mark
      return
    }
    for (const match of text.replace(INLINE_CODE, (code) => " ".repeat(code.length)).matchAll(LINK)) {
      const link = match[1]!.replace(/^<|>$/g, "")
      if (link !== "" && !SCHEME.test(link)) found.push({ line: index + 1, link })
    }
  })
  return found
}

const pathOf = (path: string): string => (path.length > 1 ? path.replace(/\/$/, "") : path)

/** Pages come from `apps/web/content` as the docs loader names them, plus the paths the build adds (`test/paths.txt`); anchors come from the page's heading ids, as the build writes them. */
export async function checkLinks(root: string): Promise<Violation[]> {
  const site = join(root, SITE)
  const entries = await docsEntries(site)
  const pages = new Set(entries.map((entry) => entry.path))
  const listed = join(site, "test/paths.txt")
  if (existsSync(listed)) for (const path of readFileSync(listed, "utf8").split("\n")) if (path !== "") pages.add(path)
  const ids = new Map<string, Set<string>>()
  for (const entry of entries) {
    const document = await parseMarkdown(entry.body, { file: entry.file })
    ids.set(entry.path, new Set(document.headings.map((heading) => publishedId(heading.id))))
  }
  const violations: Violation[] = []
  for (const entry of entries) {
    const file = relative(root, entry.file).split("\\").join("/")
    for (const { line, link } of linksOf(readFileSync(entry.file, "utf8"))) {
      let url: URL
      try {
        url = new URL(link, `https://docs.invalid${entry.path}`)
      } catch {
        violations.push({ file, line, link })
        continue
      }
      const path = pathOf(decodeURIComponent(url.pathname))
      const fragment = decodeURIComponent(url.hash.slice(1))
      const known = pages.has(path) || existsSync(join(site, "public", path))
      if (!known || (fragment !== "" && ids.has(path) && !ids.get(path)!.has(fragment)))
        violations.push({ file, line, link })
    }
  }
  return violations
}

if (import.meta.main) {
  exitOnRootProblems(missingRoots(process.cwd()))
  const violations = await checkLinks(process.cwd())
  for (const v of violations) console.error(`${v.file}:${v.line}: ${v.link}`)
  if (violations.length > 0) process.exit(1)
  console.log("docs links ok")
}
