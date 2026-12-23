import { mkdir, readdir, rm } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, relative } from "node:path"
import { layerName } from "../config/layers.ts"
import { sameText } from "../router/fold.ts"
import { expandOptional } from "../router/pattern.ts"
import type { RouteRecord } from "../scan/types.ts"
import { matchAppRule, split, type AppRule } from "../shared/route-rules.ts"
import type { HamurContext } from "./context.ts"
import { scriptBlocks } from "./source-scan.ts"
import { inAppProgram } from "./typegen.ts"
import { typeImportPath } from "./paths.ts"
import { isMarkdownPage, isMdxPage, pageSourceOf } from "../scan/markdown-pages.ts"

const q = JSON.stringify
const META_START = /\bexport\s+const\s+meta\b[^=]*=\s*/
const ERRORS_EXPORT = /\bexport\s+(?:type|interface)\s+Errors\b|\bexport\s+(?:type\s+)?\{[^}]*\bErrors\b[^}]*\}/
/** A `meta.layout` whose value is not a string literal or `false`: the build cannot know it (D8). */
const UNKNOWN = Symbol("unknown layout")

type LayoutValue = string | false | typeof UNKNOWN

/** `file` relative to `root` with `/` separators; `undefined` when `file` is not inside `root`. */
function inside(root: string, file: string): string | undefined {
  const path = relative(root, file)
  return path === "" || path.startsWith("..") || isAbsolute(path) ? undefined : path.replace(/\\/g, "/")
}

/**
 * Where a page's route types file goes, relative to `<buildDir>/types`. A page inside the app root (an in-tree layer
 * included) mirrors its path under `pages/`, which the app's `rootDirs` reaches; a page of a layer outside it goes under
 * `layers/<key>/`, which that layer's tsconfig reaches. `undefined` for a page outside every root.
 */
function typesPath(hamur: HamurContext, file: string): string | undefined {
  const own = inside(hamur.options.rootDir, file)
  if (own !== undefined) return join("pages", typesFile(own))
  const layer = hamur.options.layers
    .map((candidate) => ({ candidate, path: inside(candidate.rootDir, file) }))
    .filter(({ path }) => path !== undefined)
    .sort((a, b) => b.candidate.rootDir.length - a.candidate.rootDir.length)[0]
  return layer ? join("layers", layerName(layer.candidate), typesFile(layer.path!)) : undefined
}

/** `<page dir>/+types/<page name>.d.ts` for a page path. */
function typesFile(path: string): string {
  return join(dirname(path), "+types", `${basename(path).replace(/\.[^.]+$/, "")}.d.ts`)
}

export function paramsType(path: string): string {
  const fields: string[] = []
  for (const segment of path.split("/")) {
    const all = /^\*\*:([A-Za-z_]\w*)(\?)?$/.exec(segment)
    if (all) {
      fields.push(`${all[1]}${all[2] ? "?" : ""}: string[]`)
      continue
    }
    for (const match of segment.replace(/\\[\s\S]/g, "").matchAll(/:([A-Za-z_]\w*)(\?)?/g))
      fields.push(`${match[1]}${match[2] ? "?" : ""}: string`)
  }
  return fields.length ? `{ ${fields.join("; ")} }` : "{}"
}

/** Index after the string or template literal that opens at `start`. */
function skipString(code: string, start: number): number {
  const quote = code[start]!
  let i = start + 1
  while (i < code.length && code[i] !== quote) i += code[i] === "\\" ? 2 : 1
  return i + 1
}

/** The script code of a page: the file, or the `<script>` blocks of a `.vue` or `.svelte` file, without comments. */
export function pageCode(file: string, source: string): string {
  const code = /\.(?:vue|svelte)$/.test(file)
    ? scriptBlocks(source)
        .map((block) => source.slice(block.start, block.end))
        .join("\n")
    : source
  let out = ""
  for (let i = 0; i < code.length;) {
    const char = code[i]!
    if (char === '"' || char === "'" || char === "`") {
      const end = skipString(code, i)
      out += code.slice(i, end)
      i = end
    } else if (code.startsWith("//", i)) {
      const end = code.indexOf("\n", i)
      i = end === -1 ? code.length : end
    } else if (code.startsWith("/*", i)) {
      const end = code.indexOf("*/", i + 2)
      out += " "
      i = end === -1 ? code.length : end + 2
    } else {
      out += char
      i++
    }
  }
  return out
}

/** The `layout` key of the page's `export const meta = { … }` literal; `undefined` when it sets none. */
export function metaLayout(code: string): LayoutValue | undefined {
  const start = META_START.exec(code)
  if (!start) return undefined
  let i = start.index + start[0].length
  if (code[i] !== "{") return UNKNOWN
  let depth = 0
  let expectKey = true
  for (; i < code.length; i++) {
    const char = code[i]!
    if (char === '"' || char === "'" || char === "`") {
      const end = skipString(code, i)
      if (
        depth === 1 &&
        expectKey &&
        char !== "`" &&
        code.slice(i + 1, end - 1) === "layout" &&
        /^\s*:/.test(code.slice(end))
      )
        return layoutValue(code.slice(end).replace(/^\s*:\s*/, ""))
      i = end - 1
      expectKey = false
    } else if ("{[(".includes(char)) {
      depth++
      expectKey = depth === 1
    } else if ("}])".includes(char)) {
      if (--depth === 0) return undefined
    } else if (depth === 1 && char === ",") expectKey = true
    else if (depth === 1 && expectKey && /[\w$]/.test(char)) {
      const word = /^[\w$]+/.exec(code.slice(i))![0]
      const rest = code.slice(i + word.length)
      if (word === "layout") return /^\s*:/.test(rest) ? layoutValue(rest.replace(/^\s*:\s*/, "")) : UNKNOWN
      i += word.length - 1
      expectKey = false
    }
  }
  return UNKNOWN
}

/** The layout a page's `meta` literal names: a string, `false` for none, `undefined` when it sets none or sets it with something the build cannot read. */
export async function literalMetaLayout(file: string): Promise<string | false | undefined> {
  return (await readMetaLayout(file)) ?? undefined
}

/** `literalMetaLayout`, but `null` where the file sets a layout the build cannot read. */
export async function readMetaLayout(file: string): Promise<string | false | null | undefined> {
  const source = await Bun.file(file)
    .text()
    .catch(() => undefined)
  if (source === undefined) return undefined
  const layout = metaLayout(pageCode(file, markdownSource(file, source)))
  return layout === UNKNOWN ? null : layout
}

function layoutValue(rest: string): LayoutValue {
  const named = /^\{\s*name\s*:\s*/.exec(rest)
  if (named) return layoutValue(rest.slice(named[0].length))
  const literal = /^(["'])((?:(?!\1)[^\\\n])*)\1\s*[,}]/.exec(rest) ?? /^`([^`$\\]*)`\s*[,}]/.exec(rest)
  if (literal) return literal[2] ?? literal[1]!
  return /^false\s*[,}]/.test(rest) ? false : UNKNOWN
}

/** True when some path of the page pattern can match the rule pattern; a param (`*`, `:name`), a mixed or an optional segment may be any text. */
function mayOverlap(rule: string[], page: string[], caseSensitive: boolean): boolean {
  for (let i = 0; ; i++) {
    const a = rule[i]
    const b = page[i]
    if (
      a === "**" ||
      a?.startsWith("**:") ||
      (a?.startsWith(":") && a.endsWith("?")) ||
      b?.startsWith("**:") ||
      b?.includes("?")
    )
      return true
    if (a === undefined || b === undefined) return a === b
    if (a !== "*" && !a.startsWith(":") && !b.includes(":") && !sameText(a, b, caseSensitive)) return false
  }
}

/** The `appLayout` values a page may get: the exact one of a static path, else every overlapping rule's and none. */
export function ruleLayouts(
  rules: Record<string, AppRule>,
  page: RouteRecord,
  caseSensitive: boolean,
): Array<string | false | undefined> {
  const found = new Set<string | false | undefined>()
  for (const path of [page.path, ...(page.aliases ?? [])].flatMap(expandOptional)) {
    if (!path.includes(":")) {
      found.add(matchAppRule(rules, path, caseSensitive).appLayout)
      continue
    }
    found.add(undefined)
    const segments = split(path)
    for (const [pattern, rule] of Object.entries(rules))
      if (rule.appLayout !== undefined && mayOverlap(split(pattern), segments, caseSensitive)) found.add(rule.appLayout)
  }
  return [...found]
}

function routeTypes(chain: RouteRecord[], code: string, included: (file: string) => boolean): string {
  const page = chain.at(-1)!
  const types = join(dirname(page.file), "+types")
  const from = (file: string) => `import(${q(relative(types, file).replace(/\\/g, "/"))})`
  const dataOf = (route: RouteRecord) => {
    if (!route.reads) return "undefined"
    return included(route.file) ? `DataOf<typeof ${from(route.file)}.reads> | undefined` : "unknown"
  }
  const matches = chain.map(
    (route) =>
      `{ name: ${q(route.name)}; params: ${route === page ? "Params" : paramsType(route.path)}; data: ${dataOf(route)} }`,
  )
  return [
    ...(chain.some((route) => route.reads && included(route.file)) ? [`import type { DataOf } from "hamur/app";`] : []),
    "export declare namespace Route {",
    `  type Name = ${q(page.name)};`,
    `  type Params = ${paramsType(page.path)};`,
    `  type Errors = ${ERRORS_EXPORT.test(code) ? `${from(page.file)}.Errors` : "{}"};`,
    `  type Matches = readonly [${matches.join(", ")}];`,
    "}",
    "",
  ].join("\n")
}

const TYPE_DIRS = ["pages", "layers"]

/** A Markdown or MDX page as its `meta` export, empty when its frontmatter does not parse (the scan reports that); any other file as written. */
function markdownSource(file: string, source: string): string {
  if (!isMarkdownPage(file) && !isMdxPage(file)) return source
  try {
    return pageSourceOf(file, source, file)
  } catch {
    return ""
  }
}

const flatten = (routes: RouteRecord[]): RouteRecord[] => routes.flatMap((route) => [route, ...flatten(route.children)])

/**
 * One route types file per page, under `<buildDir>/types/pages/` or `types/layers/<key>/`. The files of pages that
 * are gone are removed first, so a rename that changes only case on a case-insensitive disk keeps the new file; a file is
 * written only when its text changed, so an editor does not reload every page on each save. Also `types/errors.d.ts`: `HamurErrors` with each page that exports `Errors`.
 */
export async function writePageTypes(hamur: HamurContext): Promise<void> {
  const dir = join(hamur.options.buildDir, "types")
  const targets = new Map<string, string>()
  const codes = new Map<string, Promise<string | undefined>>()
  const included = inAppProgram(hamur)
  const codeOf = (file: string) => {
    let code = codes.get(file)
    if (!code)
      codes.set(
        file,
        (code = Bun.file(file)
          .text()
          .then(
            (source) => pageCode(file, markdownSource(file, source)),
            () => undefined,
          )),
      )
    return code
  }
  const visit = async (routes: RouteRecord[], ancestors: RouteRecord[]) => {
    for (const route of routes) {
      const chain = [...ancestors, route]
      const path = typesPath(hamur, route.file)
      const code = await codeOf(route.file)
      if (path !== undefined && code !== undefined) targets.set(join(dir, path), routeTypes(chain, code, included))
      await visit(route.children, chain)
      for (const slot of Object.values(route.slots ?? {}))
        for (const list of [slot.routes, slot.intercepts]) await visit(list, [])
    }
  }
  await visit(hamur.routes, [])
  const declared: string[] = []
  for (const route of flatten(hamur.routes)) {
    const code = await codeOf(route.file)
    if (code !== undefined && ERRORS_EXPORT.test(code) && included(route.file))
      declared.push(`    ${q(route.name)}: import(${q(typeImportPath(dir, route.file))}).Errors;`)
  }
  targets.set(
    join(dir, "errors.d.ts"),
    ["export {};", `declare module "hamur/app" {`, "  interface HamurErrors {", ...declared, "  }", "}", ""].join("\n"),
  )
  for (const sub of TYPE_DIRS) await prune(join(dir, sub), targets)
  for (const [file, contents] of targets) {
    const current = Bun.file(file)
    if ((await current.exists()) && (await current.text()) === contents) continue
    await mkdir(dirname(file), { recursive: true })
    await Bun.write(file, contents)
  }
}

/**
 * Removes each `.d.ts` file in a `+types` directory below `dir` that is not in `keep`, then each directory that this left
 * empty; nothing else is touched, since `buildDir` is the user's to choose. `true` when `dir` is now empty.
 */
async function prune(dir: string, keep: Map<string, string>, types = false): Promise<boolean> {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return false
  }
  let left = 0
  for (const entry of entries) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (await prune(path, keep, entry.name === "+types")) await rm(path, { recursive: true, force: true })
      else left++
    } else if (types && entry.name.endsWith(".d.ts") && !keep.has(path)) await rm(path, { force: true })
    else left++
  }
  return left === 0 && entries.length > 0
}
