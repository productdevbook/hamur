import { readdir } from "node:fs/promises"
import { basename, dirname, extname, join, relative } from "node:path"
import type { ContentLoader } from "@hamur/content"
import { parseMarkdown } from "hamur/markdown"
import { DIAGNOSTICS, errorPage } from "./error-pages.ts"
import { FUNCTION_PAGES, functionPage } from "./function-pages.ts"
import { pageData } from "./page-data.ts"
import { withPresetTier } from "./preset-tiers.ts"

export interface DocsEntry {
  stem: string
  path: string
  file: string
  body: string
  directoryIndex: boolean
}

/** A page of the site: a content file, or a page written from a row of the diagnostics table, which has no file. */
export type SiteEntry = Omit<DocsEntry, "file"> & { file?: string }

const ORDER_PREFIX = /^(\d+)(?:\.(\d+))?-/
const SORT_PREFIX = /^(\d+)\./
const INCLUDE = /^@include (\S+)\s*$/
const FENCE = "````"
const SAMPLES = /^samples\//
const EXAMPLES = /^examples\//

const slug = (name: string) => name.replace(ORDER_PREFIX, "")
const orderOf = (segment: string) =>
  segment.replace(
    ORDER_PREFIX,
    (_, major: string, minor = "") => `${Number(major) * 1000 + Number(minor.padEnd(3, "0"))}.`,
  )

function compareSegment(a: string, b: string): number {
  const left = SORT_PREFIX.exec(a)
  const right = SORT_PREFIX.exec(b)
  if (left && !right) return -1
  if (!left && right) return 1
  if (left && right && left[1] !== right[1]) return Number(left[1]) - Number(right[1])
  return a < b ? -1 : a > b ? 1 : 0
}

function compareStem(a: string, b: string): number {
  const left = a.split("/")
  const right = b.split("/")
  for (let at = 0; at < Math.min(left.length, right.length); at++) {
    const order = compareSegment(left[at]!, right[at]!)
    if (order !== 0) return order
  }
  return left.length - right.length
}

// A docs app copied elsewhere (the versions test) still reads examples/ from the checkout it came from.
async function fromRepo(root: string, path: string): Promise<ReturnType<typeof Bun.file>> {
  for (let dir = root; ; dir = dirname(dir)) {
    const file = Bun.file(join(dir, path))
    if (await file.exists()) return file
    if (dirname(dir) === dir) return Bun.file(join(root, "..", path))
  }
}

const FENCE_LINE = /^\s*(`{3,}|~{3,})/
const TABLE_ROW = /^\s*\|.*\|\s*$/
const TABLE_RULE = /^\s*\|[\s:|-]+$/

/** The Markdown with the padding of its tables taken out: the formatter aligns the columns of a file, and a reader of `<page>.md` pays for each space. */
function compactTables(source: string): string {
  let fence = ""
  return source
    .split("\n")
    .map((line) => {
      const mark = FENCE_LINE.exec(line)?.[1]
      if (mark && !fence) fence = mark
      else if (mark?.startsWith(fence)) fence = ""
      if (fence || !TABLE_ROW.test(line)) return line
      const row = TABLE_RULE.test(line) ? line.replace(/-{4,}/g, "---") : line
      return row.replace(/(?<!\\)\| {2,}/g, "| ").replace(/ {2,}\|/g, " |")
    })
    .join("\n")
}

async function expandIncludes(source: string, root: string, file: string): Promise<string> {
  const lines: string[] = []
  for (const line of source.split("\n")) {
    const match = INCLUDE.exec(line)
    if (!match) {
      lines.push(line)
      continue
    }
    const sample = EXAMPLES.test(match[1]!) ? await fromRepo(root, match[1]!) : Bun.file(join(root, match[1]!))
    if (!(await sample.exists())) throw new Error(`${file} includes ${match[1]}, which does not exist`)
    lines.push(
      `${FENCE}${extname(match[1]!).slice(1)} [${match[1]!.replace(SAMPLES, "")}]`,
      (await sample.text()).trimEnd(),
      FENCE,
    )
  }
  return lines.join("\n")
}

async function walk(
  root: string,
  contentDir: string,
  dir: string,
  urlPrefix: string,
  stemPrefix: string,
  entries: DocsEntry[],
): Promise<void> {
  for (const entry of await readdir(join(contentDir, dir), { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name.startsWith("_")) continue
    if (entry.isDirectory()) {
      await walk(
        root,
        contentDir,
        join(dir, entry.name),
        `${urlPrefix}${slug(entry.name)}/`,
        `${stemPrefix}${orderOf(entry.name)}/`,
        entries,
      )
      continue
    }
    if (extname(entry.name) !== ".md") continue
    const name = basename(entry.name, ".md")
    const file = join(contentDir, dir, entry.name)
    const directoryIndex = name === "index"
    const path = directoryIndex ? urlPrefix.replace(/(.)\/$/, "$1") : `${urlPrefix}${slug(name)}`
    if (entries.some((other) => other.path === path))
      throw new Error(`${file} has the same URL ${path} as another content file`)
    entries.push({
      stem: `${stemPrefix}${orderOf(name)}`,
      path,
      file,
      body: await expandIncludes(compactTables(await Bun.file(file).text()), root, file),
      directoryIndex,
    })
  }
}

/** The pages of `<root>/content`: the path is the file name without its number prefix; the stem is a sort key (`02.5-a` becomes `2500.a`) that the navigation orders by. */
export async function docsEntries(root: string): Promise<DocsEntry[]> {
  const entries: DocsEntry[] = []
  await walk(root, join(root, "content"), "", "/", "", entries)
  return entries.sort((a, b) => compareStem(a.stem, b.stem))
}

/** The content files, then the pages of one function, then a page at `/errors/<code>` for every code of the diagnostics table, whose body after the heading `content/errors/<code>.md` replaces. */
export async function siteEntries(root: string): Promise<SiteEntry[]> {
  const entries: SiteEntry[] = await docsEntries(root)
  const overrides = new Map(entries.map((entry) => [entry.path, entry]))
  for (const [path, { page }] of Object.entries(FUNCTION_PAGES)) {
    const reference = overrides.get(page)!
    const body = await expandIncludes(functionPage(path, reference.body), root, path)
    entries.push({
      stem: `${reference.stem}/${path.split("/").at(-1)}`,
      path,
      ...(reference.file ? { file: reference.file } : {}),
      body,
      directoryIndex: false,
    })
  }
  for (const code of Object.keys(DIAGNOSTICS)) {
    const path = `/errors/${code}`
    const override = overrides.get(path)
    if (override) override.body = errorPage(code, override.body)
    else entries.push({ stem: `errors/${code}`, path, body: errorPage(code), directoryIndex: false })
  }
  return entries.sort((a, b) => compareStem(a.stem, b.stem))
}

const SENTENCE = /^.+?[.!?](?=\s|$)/
const DESCRIPTION_LIMIT = 200

/** The first sentence of the page's first paragraph, 200 characters at most: the line `llms.txt` shows after a page's link. */
export async function firstSentence(body: string, file: string): Promise<string | undefined> {
  const text = (await parseMarkdown(body, { file })).description?.replace(/\s+/g, " ").trim()
  if (!text) return undefined
  const sentence = SENTENCE.exec(text)?.[0] ?? text
  return sentence.length <= DESCRIPTION_LIMIT
    ? sentence
    : `${sentence.slice(0, DESCRIPTION_LIMIT - 1).replace(/\s+\S*$/, "")}…`
}

export function docsLoader(): ContentLoader {
  return {
    name: "docs",
    async load(ctx) {
      const entries = await siteEntries(ctx.rootDir)
      const bodies = new Map(entries.map((entry) => [entry.path, entry.body]))
      const kept = new Set(entries.map((entry) => entry.stem))
      for (const key of ctx.store.keys()) if (!kept.has(key)) ctx.store.delete(key)
      for (const { stem, path, file, body, directoryIndex } of entries) {
        const description = file ? await firstSentence(body, file) : undefined
        const data = {
          ...(directoryIndex ? { directoryIndex: true } : {}),
          ...(description ? { description } : {}),
          ...(await pageData(ctx.rootDir, path, file && relative(join(ctx.rootDir, "content"), file), bodies)),
        }
        ctx.store.set({
          id: stem,
          stem,
          path,
          ...(file ? { file } : {}),
          body: withPresetTier(body, path),
          data,
          digest: ctx.digest(
            `${file ? relative(ctx.rootDir, file) : path}\0${JSON.stringify(data)}\0${withPresetTier(body, path)}`,
          ),
        })
      }
    },
  }
}
