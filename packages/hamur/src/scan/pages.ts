import { readdir } from "node:fs/promises"
import { extname, join, relative } from "node:path"
import type { RouteRecord, RouteSlot } from "./types.ts"
import { isLoadFile, LOAD_EXTENSIONS, loadFields, loadFileOf, oldFileError, orphanError } from "./page-modules.ts"
import { checkFolderConfig } from "./folder-config.ts"
import {
  metaLiteralsOf,
  parentsOf,
  serverPageOf,
  setReadLiterals,
  setsOnlyDynamicParams,
  type MetaLiterals,
} from "./page-meta.ts"
import { expandOptional, InvalidPatternError, parsePagePath, type Segment } from "../router/pattern.ts"
import { scanParams } from "./params.ts"
import { isReservedName, NO_IGNORE, type Ignore } from "./ignore.ts"
import { MARKDOWN_EXTENSION, MDX_EXTENSION, mdxExportNames } from "./markdown-pages.ts"
import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { slashPath } from "../shared/slash-path.ts"

const PARAM_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
const IGNORED_FILE = /\.(test|spec)\.[^/]+$|\.d\.ts$/

export interface ScanPagesOptions {
  pagesDir: string
  extensions: string[]
  /** The paths in reserved-name warnings are relative to it. */
  rootDir?: string
  /** The `app/params` folders a `[id=integer]` matcher is looked up in, highest priority first; default the one beside `pagesDir`. */
  paramsDirs?: string[]
  ignore?: Ignore
  /** `.md` and `.mdx` files are pages too, after `extensions`; convention files (`_error`, `x.error`, …) stay in `extensions`. */
  markdown?: boolean
}

const CONVENTION_KINDS = ["error", "not-found", "pending"]
const FOLDER_FILES = ["error", "not-found", "pending", "template", "meta"]
const METADATA_NAMES = { "opengraph-image": "an Open Graph image", "twitter-image": "a Twitter image" } as const

/** A page file named like a metadata file fails the build. */
function metadataNames(pages: Page[], rootDir: string | undefined): void {
  for (const page of pages) {
    const name = page.segments.at(-1)!
    if (!Object.hasOwn(METADATA_NAMES, name)) continue
    const shown = slashPath(rootDir ? relative(rootDir, page.file) : page.file)
    throw new ScanError(
      "HAMUR_E1001",
      diagnostic("HAMUR_E1001", { name, metadata: METADATA_NAMES[name as keyof typeof METADATA_NAMES] }),
      { at: shown },
    )
  }
}

export class ScanError extends DiagnosticError {}

export interface Page {
  key: string
  file: string
  /** The page's `x.load.ts`. */
  loader?: string
  segments: string[]
  path: string
  name: string
  shape: string
  /** The page is a `(group).<ext>` file, a pathless layout. */
  pathless?: true
  /** The group folders of the page file, without parentheses, outermost first. */
  groups: string[]
  /** Param name → matcher name. */
  matchers?: Record<string, string>
  /** What `meta.path`, `meta.alias`, `meta.redirect` and `meta.rules` of the file read as. */
  literals?: MetaLiterals
  /** The page is in slot `name` of the page `owner` (its key); `rest` is its name below the slot. */
  slot?: { name: string; owner: string; rest: string }
  /** The page is under the intercepting folder `folder` (its key) of its slot. */
  intercept?: { kind: "." | ".." | "..."; folder: string }
}

/** `underscored` collects the `_` files of the folders walked; folders with the ignore prefix are never walked, and the reserved `_` names are read but never listed unless `_` is the prefix. */
export async function listFiles(
  dir: string,
  prefix = "",
  underscored?: string[],
  ignore: Ignore = NO_IGNORE,
): Promise<string[]> {
  let entries
  try {
    entries = await readdir(join(dir, prefix), { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  const files: string[] = []
  for (const entry of entries) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    if (ignore.ignored(join(dir, rel), entry.isDirectory())) continue
    if (entry.name.startsWith("_") && underscored && !entry.isDirectory() && !IGNORED_FILE.test(entry.name))
      underscored.push(rel)
    if (entry.name.startsWith(ignore.prefix) || entry.name.startsWith(".")) continue
    if (underscored && entry.name.startsWith("_") && !entry.isDirectory() && isReservedName(entry.name)) continue
    if (entry.isDirectory()) files.push(...(await listFiles(dir, rel, underscored, ignore)))
    else if (!IGNORED_FILE.test(entry.name)) files.push(rel)
  }
  return files.sort()
}

function checkName(name: string, file: string): void {
  if (!PARAM_NAME.test(name)) {
    throw new ScanError("HAMUR_E1002", diagnostic("HAMUR_E1002", { name, file, pattern: String(PARAM_NAME) }))
  }
}

const RESERVED = /[:?]/
const GROUP_SEGMENT = /^\(.*\)$/
const SLOT_SEGMENT = /^@[a-z][a-z0-9-]*$/
const INTERCEPT_SEGMENT = /^\((\.{1,3})\)(.+)$/
const BRACKET = /(\[\[\.\.\.[^\][]*\]\]|\[\[[^\][]*\]\]|\[\.\.\.[^\][]*\]|\[[^\][]*\])/
const PATTERN_SYNTAX = /[:?*\\]/g

function checkLiteral(text: string, segment: string, file: string): void {
  const reserved = RESERVED.exec(text)
  if (reserved) {
    const hex = reserved[0].charCodeAt(0).toString(16).padStart(2, "0")
    throw new ScanError("HAMUR_E1003", diagnostic("HAMUR_E1003", { reserved: reserved[0], segment, file, hex }))
  }
}

/** The character of `[x+HH]`, `[u+HHHH]` or `[.]`; `undefined` when the bracket is not an escape. */
function escapeOf(token: string, file: string): string | undefined {
  const inner = token.slice(1, -1)
  if (inner === ".") return "."
  if (!/^[xu]\+/.test(inner)) return undefined
  const match = /^(?:x\+([0-9A-Fa-f]{2})|u\+([0-9A-Fa-f]{4}))$/.exec(inner)
  if (!match) throw new ScanError("HAMUR_E1004", diagnostic("HAMUR_E1004", { token, file }))
  const code = Number.parseInt((match[1] ?? match[2])!, 16)
  if (code === 0x2f) throw new ScanError("HAMUR_E1005", diagnostic("HAMUR_E1005", { token, file }))
  if (code < 0x20 || (code >= 0x7f && code <= 0x9f))
    throw new ScanError("HAMUR_E1006", diagnostic("HAMUR_E1006", { token, file }))
  if (code >= 0xd800 && code <= 0xdfff) throw new ScanError("HAMUR_E1007", diagnostic("HAMUR_E1007", { token, file }))
  return String.fromCharCode(code)
}

interface Converted {
  path: string
  name: string
  /** The path with each param as `:` and its matcher name after `=`, which tells `[id=integer]` from `[id]` in the duplicate check. */
  shape: string
  params: string[]
  matchers?: Record<string, string>
  kind: "static" | "mixed" | "required" | "optional" | "catchAll" | "optionalCatchAll"
}

/** `id` or `id=integer`, the text between the brackets of a param. */
function paramOf(inner: string, file: string): { name: string; matcher?: string } {
  const equals = inner.indexOf("=")
  const name = equals === -1 ? inner : inner.slice(0, equals)
  checkName(name, file)
  return equals === -1 ? { name } : { name, matcher: inner.slice(equals + 1) }
}

type Piece = { text: string; path: string; name: string } | { token: string }

function convertSegment(segment: string, file: string): Converted {
  const pieces: Piece[] = []
  segment.split(BRACKET).forEach((part, index) => {
    if (index % 2 === 0) {
      if (/[[\]]/.test(part)) throw new ScanError("HAMUR_E1008", diagnostic("HAMUR_E1008", { segment, file }))
      checkLiteral(part, segment, file)
      if (part) pieces.push({ text: part, path: part.replaceAll("\\", "\\\\"), name: part })
      return
    }
    const escaped = escapeOf(part, file)
    if (escaped === undefined) pieces.push({ token: part })
    else pieces.push({ text: escaped, path: escaped.replace(PATTERN_SYNTAX, "\\$&"), name: part.slice(1, -1) })
  })

  const tokens = pieces.filter((piece): piece is { token: string } => "token" in piece)
  if (tokens.length === 0) {
    const path = pieces.map((piece) => (piece as { path: string }).path).join("")
    return {
      path,
      name: pieces.map((piece) => (piece as { name: string }).name).join(""),
      shape: path,
      params: [],
      kind: "static",
    }
  }

  const form = (token: string) => {
    const wide = /^\[(\[?)(\.\.\.)?(.*?)\]\]?$/.exec(token)!
    const optional = wide[1] === "["
    const catchAll = wide[2] === "..."
    return { optional, catchAll, ...paramOf(wide[3]!, file) }
  }
  const forms = tokens.map((piece) => form(piece.token))
  if (pieces.length === 1) {
    const { optional, catchAll, name, matcher } = forms[0]!
    const prefix = catchAll ? "**:" : ":"
    const suffix = optional ? "?" : ""
    return {
      path: `${prefix}${name}${suffix}`,
      name,
      shape: `${prefix}${matcher === undefined ? "" : `=${matcher}`}${suffix}`,
      params: [name],
      ...(matcher === undefined ? {} : { matchers: { [name]: matcher } }),
      kind: catchAll ? (optional ? "optionalCatchAll" : "catchAll") : optional ? "optional" : "required",
    }
  }
  if (forms.some((entry) => entry.catchAll)) throw new ScanError("HAMUR_E1009", diagnostic("HAMUR_E1009", { file }))
  if (forms.some((entry) => entry.optional) && forms.length > 1)
    throw new ScanError("HAMUR_E1010", diagnostic("HAMUR_E1010", { file }))

  const matchers: Record<string, string> = {}
  let path = ""
  let shape = ""
  let name = ""
  let next = 0
  for (const piece of pieces) {
    if ("token" in piece) {
      const { optional, name: param, matcher } = forms[next++]!
      if (matcher !== undefined) matchers[param] = matcher
      path += `:${param}${optional ? "?" : ""}`
      shape += `:${matcher === undefined ? "" : `=${matcher}`}${optional ? "?" : ""}`
      name += param
    } else {
      path += piece.path
      shape += piece.path
      name += piece.name
    }
  }
  return {
    path,
    name,
    shape,
    params: forms.map((entry) => entry.name),
    ...(Object.keys(matchers).length ? { matchers } : {}),
    kind: "mixed",
  }
}

function checkOptional(path: string, file: string, at?: string): void {
  if (expandOptional(path).some((pattern) => expandOptional(pattern).length > 1))
    throw new ScanError("HAMUR_E1486", diagnostic("HAMUR_E1486", { file }), { at })
}

export function buildPage(rel: string, extension: string, pagesDir: string, loader: string | undefined): Page {
  const file = join(pagesDir, rel)
  const key = rel.slice(0, -extension.length)
  const raw = key.split("/")
  const pathParts: string[] = []
  const nameParts: string[] = []
  const shapeParts: string[] = []
  const matchers: Record<string, string> = {}
  const seen = new Set<string>()
  const groups: string[] = []
  const pathless = GROUP_SEGMENT.test(raw.at(-1)!)
  const pathlessName: string[] = []
  let closed = false
  const slotIndex = raw.findIndex((segment, index) => index < raw.length - 1 && SLOT_SEGMENT.test(segment))
  const interceptIndex =
    slotIndex === -1 ? -1 : raw.findIndex((segment, index) => index > slotIndex && INTERCEPT_SEGMENT.test(segment))
  const interceptKind =
    interceptIndex === -1 ? undefined : (INTERCEPT_SEGMENT.exec(raw[interceptIndex]!)![1] as "." | ".." | "...")
  const partParams: string[][] = []

  raw.forEach((written, index) => {
    if (index === slotIndex) return
    let segment = written
    if (index === interceptIndex) {
      const dropped =
        interceptKind === "." ? 0 : interceptKind === ".." ? Math.min(1, pathParts.length) : pathParts.length
      for (const names of partParams.splice(pathParts.length - dropped)) {
        for (const param of names) {
          seen.delete(param)
          delete matchers[param]
        }
      }
      pathParts.length -= dropped
      shapeParts.length -= dropped
      segment = INTERCEPT_SEGMENT.exec(written)![2]!
    }
    if (GROUP_SEGMENT.test(segment)) {
      if (index < raw.length - 1) groups.push(segment.slice(1, -1))
      pathlessName.push(segment)
      return
    }
    if (index === raw.length - 1 && segment === "index") return
    if (closed) throw new ScanError("HAMUR_E1011", diagnostic("HAMUR_E1011", { file }))
    const converted = convertSegment(segment, file)
    closed = converted.kind === "catchAll" || converted.kind === "optionalCatchAll"
    for (const param of converted.params) {
      if (seen.has(param)) throw new ScanError("HAMUR_E1012", diagnostic("HAMUR_E1012", { param, file }))
      seen.add(param)
    }
    Object.assign(matchers, converted.matchers)
    partParams.push(converted.params)
    pathParts.push(converted.path)
    nameParts.push(converted.name)
    pathlessName.push(converted.name)
    shapeParts.push(converted.shape)
  })

  const path = `/${pathParts.join("/")}`
  checkOptional(path, file)
  return {
    key,
    file,
    loader,
    segments: raw,
    path,
    name: pathless ? pathlessName.join("-") : nameParts.join("-") || "index",
    shape: `/${shapeParts.join("/")}`,
    ...(pathless ? { pathless: true as const } : {}),
    groups,
    ...(Object.keys(matchers).length ? { matchers } : {}),
    ...(interceptKind
      ? { intercept: { kind: interceptKind, folder: raw.slice(0, interceptIndex + 1).join("/") } }
      : {}),
    ...(slotIndex === -1
      ? {}
      : {
          slot: {
            name: raw[slotIndex]!.slice(1),
            owner: raw.slice(0, slotIndex).join("/"),
            rest: (pathless
              ? pathlessName.slice(slotIndex)
              : nameParts.slice(raw.slice(0, slotIndex).filter((segment) => !GROUP_SEGMENT.test(segment)).length)
            ).join("-"),
          },
        }),
  }
}

/** `""` for a page of the main tree, else the slot folder (`dash/@team`) or intercepting folder (`feed/@modal/(..)photo`) the page sits in. */
const scopeOf = (page: Page) => page.intercept?.folder ?? (page.slot ? `${page.slot.owner}/@${page.slot.name}` : "")

/** `<slot folder>/default.<ext>`, the slot's fallback and not the page `/default`. */
function slotDefaultOf(rel: string, extension: string): { owner: string; name: string } | undefined {
  const parts = rel.slice(0, -extension.length).split("/")
  if (parts.length < 3 || parts.at(-1) !== "default" || !SLOT_SEGMENT.test(parts.at(-2)!)) return undefined
  return { owner: parts.slice(0, -2).join("/"), name: parts.at(-2)!.slice(1) }
}

/** The build errors of slot folders, intercepting folders and `@<slot>.<ext>` files. */
function checkSlots(
  files: string[],
  fileSet: Set<string>,
  byLength: string[],
  pagesDir: string,
  rootDir: string | undefined,
): void {
  const shown = (rel: string) => {
    const file = join(pagesDir, rel)
    return slashPath(rootDir ? relative(rootDir, file) : file)
  }
  const pageAt = (base: string) =>
    byLength.some(
      (ext) =>
        fileSet.has(`${base}${ext}`) && !isLoadFile(`${base}${ext}`) && !/\.(?:error|not-found|pending)$/.test(base),
    )
  for (const rel of files) {
    const folders = rel.split("/").slice(0, -1)
    const first = folders.findIndex((segment) => SLOT_SEGMENT.test(segment))
    if (first !== -1) {
      const inner = folders.findIndex((segment, index) => index > first && SLOT_SEGMENT.test(segment))
      if (inner !== -1)
        throw new ScanError("HAMUR_E1013", diagnostic("HAMUR_E1013", {}), {
          at: shown(folders.slice(0, inner + 1).join("/")),
        })
      const folder = shown(folders.slice(0, first + 1).join("/"))
      if (first === 0)
        throw new ScanError("HAMUR_E1014", diagnostic("HAMUR_E1014", { shown: shown(""), group: shown("(main)") }), {
          at: folder,
        })
      const owner = folders.slice(0, first).join("/")
      if (!pageAt(owner))
        throw new ScanError("HAMUR_E1015", diagnostic("HAMUR_E1015", { owner: shown(owner) }), {
          at: folder,
        })
    }
    const intercepting = folders.findIndex((segment) => INTERCEPT_SEGMENT.test(segment))
    if (intercepting !== -1 && (first === -1 || intercepting < first))
      throw new ScanError("HAMUR_E1016", diagnostic("HAMUR_E1016", {}), {
        at: shown(folders.slice(0, intercepting + 1).join("/")),
      })
    const parts = rel.split("/")
    const up = first === -1 ? -1 : parts.findIndex((segment, index) => index > first && INTERCEPT_SEGMENT.test(segment))
    if (
      up !== -1 &&
      INTERCEPT_SEGMENT.exec(parts[up]!)![1] === ".." &&
      !parts.slice(0, up).some((segment) => !GROUP_SEGMENT.test(segment) && !SLOT_SEGMENT.test(segment))
    ) {
      throw new ScanError("HAMUR_E1017", diagnostic("HAMUR_E1017", {}), { at: shown(parts.slice(0, up + 1).join("/")) })
    }
    const extension = byLength.find((ext) => rel.endsWith(ext) && !isLoadFile(rel))
    if (extension && SLOT_SEGMENT.test(rel.slice(0, -extension.length).split("/").at(-1)!)) {
      const base = shown(rel.slice(0, -extension.length))
      throw new ScanError("HAMUR_E1018", diagnostic("HAMUR_E1018", { base, extension }), { at: shown(rel) })
    }
  }
}

const ungrouped = (key: string) =>
  key
    .split("/")
    .filter((segment) => !GROUP_SEGMENT.test(segment))
    .join("/")

/** `child` is the index of the folder of `parent`, directly or below group folders (`admin` + `admin/(tools)/index`). */
function indexOf(parent: Page, child: Page): boolean {
  return child.key.startsWith(`${parent.key}/`) && ungrouped(child.key.slice(parent.key.length + 1)) === "index"
}

function isNestedIndex(a: Page, b: Page): boolean {
  return indexOf(a, b) || indexOf(b, a)
}

/** `path` with each param as `:` and its matcher after `=`, the form `Page.shape` has. */
function shapeOf(path: string, matchers: Record<string, string> | undefined): string {
  return path.replace(
    /(?<!\\)(\*\*)?:([A-Za-z_]\w*)/g,
    (_, catchAll: string | undefined, name: string) =>
      `${catchAll ?? ""}:${matchers?.[name] === undefined ? "" : `=${matchers[name]}`}`,
  )
}

const paramsOfSegments = (segments: Segment[]): string[] =>
  segments.flatMap((segment) =>
    segment.kind === "static"
      ? []
      : segment.kind === "mixed"
        ? segment.parts.flatMap((part) => (typeof part === "string" ? [] : [part.param]))
        : [segment.name],
  )

/** Reads `meta.path`, `meta.alias`, `meta.redirect`, `meta.rules`, `meta.serverOnly`, `meta.hydrate` and `meta.dynamicParams` of every page file and applies `path` to the page; of a pathless page, only what `metaLiteralsOf` says. */
async function readPageLiterals(pages: Page[], rootDir: string | undefined): Promise<void> {
  for (const page of pages) {
    const shown = slashPath(rootDir ? relative(rootDir, page.file) : page.file)
    const source = await Bun.file(page.file).text()
    const literals = metaLiteralsOf(page.file, source, shown, page.pathless)
    if (literals.hydrate !== undefined && (page.slot || page.intercept))
      throw new ScanError("HAMUR_E1483", diagnostic("HAMUR_E1483", { file: shown }))
    if (page.pathless) {
      if (Object.keys(literals).length) page.literals = literals
      continue
    }
    if (
      literals.path === undefined &&
      literals.alias === undefined &&
      literals.redirect === undefined &&
      literals.rules === undefined &&
      literals.serverOnly === undefined &&
      literals.hydrate === undefined &&
      literals.ssr === undefined &&
      literals.dynamicParams === undefined &&
      literals.title === undefined
    )
      continue
    const parse = (key: "path" | "alias", pattern: string) => {
      checkOptional(pattern, shown)
      try {
        return paramsOfSegments(parsePagePath(pattern))
      } catch (error) {
        if (error instanceof InvalidPatternError)
          throw new ScanError("HAMUR_E1019", diagnostic("HAMUR_E1019", { key, pattern, shown, reason: error.message }))
        throw error
      }
    }
    const parent = pages.some((other) => other !== page && other.key.startsWith(`${page.key}/`))
    if (literals.serverOnly) {
      if (parent) throw new ScanError("HAMUR_E1020", diagnostic("HAMUR_E1020", { shown }))
      if (page.slot || page.intercept) throw new ScanError("HAMUR_E1021", diagnostic("HAMUR_E1021", { shown }))
      serverPageOf(page.file, source, shown)
    }
    if (literals.path !== undefined) {
      if (parent) throw new ScanError("HAMUR_E1022", diagnostic("HAMUR_E1022", { shown }))
      const params = parse("path", literals.path)
      for (const [param, matcher] of Object.entries(page.matchers ?? {})) {
        if (!params.includes(param))
          throw new ScanError("HAMUR_E1023", diagnostic("HAMUR_E1023", { path: literals.path, shown, param, matcher }))
      }
      page.path = literals.path
      page.shape = shapeOf(literals.path, page.matchers)
    }
    const own = paramsOfSegments(parsePagePath(page.path))
    for (const alias of literals.alias ?? []) {
      const params = parse("alias", alias)
      if (params.length !== own.length || !params.every((param) => own.includes(param)))
        throw new ScanError(
          "HAMUR_E1024",
          diagnostic("HAMUR_E1024", { alias, shown, path: page.path, own: own.join(", ") || "none" }),
        )
    }
    page.literals = literals
  }
}

const transpiler = new Bun.Transpiler({ loader: "ts" })

const SEARCH_KEYS = /\bexport\s+const\s+searchKeys\s*=\s*\[/g
const STRING_LITERAL = /^(?:"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')/

function stringValue(literal: string): string {
  if (literal.startsWith('"')) return JSON.parse(literal) as string
  return JSON.parse(`"${literal.slice(1, -1).replace(/\\'/g, "'").replace(/"/g, '\\"')}"`) as string
}

/** The `export const searchKeys = ["a", "b"]` literal of a loader file; `undefined` when it exports none, any other value fails. */
export function searchKeysOf(source: string, exports: string[], shown: string): string[] | undefined {
  if (!exports.includes("searchKeys")) return undefined
  const fail = () => new ScanError("HAMUR_E1025", diagnostic("HAMUR_E1025", {}), { at: shown })
  let code: string
  try {
    code = transpiler.transformSync(source)
  } catch {
    throw fail()
  }
  const starts = [...code.matchAll(SEARCH_KEYS)]
  if (starts.length !== 1) throw fail()
  const start = starts[0]!
  let rest = code.slice(start.index + start[0].length)
  const keys: string[] = []
  for (;;) {
    rest = rest.trimStart()
    if (rest.startsWith("]")) break
    const literal = STRING_LITERAL.exec(rest)?.[0]
    if (literal === undefined) throw fail()
    try {
      keys.push(stringValue(literal))
    } catch {
      throw fail()
    }
    rest = rest.slice(literal.length).trimStart()
    if (rest.startsWith(",")) rest = rest.slice(1)
    else if (!rest.startsWith("]")) throw fail()
  }
  if (!rest.slice(1).startsWith(";")) throw fail()
  return [...new Set(keys)]
}

const DYNAMIC_PARAMS = /^export\s+const\s+dynamicParams\s*=\s*(true|false)\s*;?\s*$/gm

/** The literal `true` or `false` of `export const dynamicParams` in a loader file; `undefined` when it exports none, any other value fails. */
export function dynamicParamsOf(source: string, exports: string[], shown: string): boolean | undefined {
  if (!exports.includes("dynamicParams")) return undefined
  const fail = () => new ScanError("HAMUR_E1026", diagnostic("HAMUR_E1026", { name: "dynamicParams", shown }))
  let code: string
  try {
    code = transpiler.transformSync(source)
  } catch {
    throw fail()
  }
  const found = [...code.matchAll(DYNAMIC_PARAMS)]
  if (found.length !== 1) throw fail()
  return found[0]![1] === "true"
}

const BLOCKING = /^export\s+const\s+blocking\s*=\s*(.*?)\s*;?\s*$/gm
const BLOCKING_SOURCE =
  /\bexport\s+const\s+blocking\s*(?::[^=]*)?=\s*false\s*(?:as\s+const|satisfies\s+\w+)?\s*(?:;|$)/m

/** `export const blocking = false` of a load file; `undefined` when it exports none, any value but the literal `false` fails. */
export function blockingOf(source: string, exports: string[], shown: string): false | undefined {
  if (!exports.includes("blocking")) return undefined
  const fail = () => new ScanError("HAMUR_E1027", diagnostic("HAMUR_E1027", { shown }))
  let code: string
  try {
    code = transpiler.transformSync(source)
  } catch {
    throw fail()
  }
  const found = [...code.matchAll(BLOCKING)]
  // The transpiler folds `!1` to `false` and may print `let` as `const`, so the source itself must hold the literal too.
  if (found.length !== 1 || found[0]![1] !== "false" || !BLOCKING_SOURCE.test(source)) throw fail()
  return false
}

export const SCRIPT_LOADERS: Record<string, "js" | "jsx" | "ts" | "tsx"> = {
  js: "js",
  mjs: "js",
  cjs: "js",
  jsx: "jsx",
  ts: "ts",
  mts: "ts",
  cts: "ts",
  tsx: "tsx",
}
export const SCRIPT_FILE = /\.([cm]?[jt]sx?)$/
export const SCRIPT_BLOCK = /<script\b[^>]*>([\s\S]*?)<\/script>/g
const scanners = new Map<string, Bun.Transpiler>()
const SERVER_EXPORTS = ["load", "head", "action", "actions"]
const ENTRIES_ADVICE = {
  dynamicParams: "write it in meta: { dynamicParams: false }",
  generateStaticParams: "export entries in its place",
}

/** The export names of a script file, of the `<script>` blocks of a `.vue` or `.svelte` file, or of an `.mdx` file's ESM; none for another file or one that does not parse (the build reports that). */
export async function exportedNames(file: string): Promise<string[]> {
  if (file.endsWith(MDX_EXTENSION)) return mdxExportNames(await Bun.file(file).text())
  const ext = SCRIPT_FILE.exec(file)?.[1]
  if (!ext && !/\.(?:vue|svelte)$/.test(file)) return []
  const loader = ext ? SCRIPT_LOADERS[ext]! : "ts"
  let transpiler = scanners.get(loader)
  if (!transpiler) scanners.set(loader, (transpiler = new Bun.Transpiler({ loader })))
  const source = await Bun.file(file).text()
  const blocks = ext ? [source] : [...source.matchAll(SCRIPT_BLOCK)].map((block) => block[1]!)
  return blocks.flatMap((code) => {
    try {
      return transpiler.scan(code).exports
    } catch {
      return []
    }
  })
}

const scannerOf = (ext: string): Bun.Transpiler => {
  const loader = SCRIPT_LOADERS[ext]!
  let transpiler = scanners.get(loader)
  if (!transpiler) scanners.set(loader, (transpiler = new Bun.Transpiler({ loader })))
  return transpiler
}

/** The page module exports the 404 of an unlisted param never reads: the component, which the not-found component replaces, what the build has read, and the client navigation hooks. */
const REFUSAL_INERT_EXPORTS = ["default", "reads", "entries", "shouldRefresh", "onEnter", "onStay", "onLeave"]
const EXPORT_ALL = /^export\s*\*\s*from\b/m

/** Where `code` exports `name`, for source order: `Bun.Transpiler.scan` lists export names sorted. */
function exportAt(code: string, name: string): number {
  const escaped = name.replace(/[$]/g, "\\$&")
  const declared = new RegExp(
    `\\bexport\\s+(?:async\\s+)?(?:const|let|var|function\\s*\\*?|class)\\s+${escaped}(?![\\w$])`,
  ).exec(code)
  const listed = new RegExp(
    `\\bexport\\s*(?:\\*\\s*as\\s+${escaped}(?![\\w$])|\\{[^}]*?(?<![\\w$])${escaped}(?![\\w$]))`,
  ).exec(code)
  return Math.min(declared?.index ?? Infinity, listed?.index ?? Infinity)
}

/** The export names of a script file in source order and whether it re-exports everything of another module; `undefined` when it does not parse. */
function scriptExports(file: string, source: string): { names: string[]; all: boolean; code: string } | undefined {
  const transpiler = scannerOf(SCRIPT_FILE.exec(file)![1]!)
  let code: string
  let names: string[]
  try {
    names = transpiler.scan(source).exports
    code = transpiler.transformSync(source)
  } catch {
    return undefined
  }
  return {
    names: names.toSorted((a, b) => exportAt(code, a) - exportAt(code, b) || 0),
    all: EXPORT_ALL.test(code),
    code,
  }
}

/** What a page file and its load file add to the 404 of a param a `dynamicParams: false` page did not list, one reason each. */
export async function refusalNeedsOf(page: string, loader: string | undefined): Promise<string[]> {
  const needs: string[] = []
  if (!SCRIPT_FILE.test(page)) {
    needs.push(`its page file is a ${extname(page)} file, whose exports the build does not list`)
  } else {
    const found = scriptExports(page, await Bun.file(page).text())
    const names =
      found?.names.filter(
        (name) => !REFUSAL_INERT_EXPORTS.includes(name) && !(name === "meta" && setsOnlyDynamicParams(found.code)),
      ) ?? []
    if (names.length) needs.push(`its page file exports ${names.join(", ")}`)
    if (found?.all) needs.push("its page file re-exports everything of another module")
  }
  if (loader) {
    const found = scriptExports(loader, await Bun.file(loader).text())
    if (found?.names.includes("headers")) needs.push("its load file exports headers")
    if (found?.all) needs.push("its load file re-exports everything of another module")
  }
  return needs
}

/** The first of `load`, `head`, `action`, `actions` that a page or layout file exports. */
export function misplacedExport(exports: string[]): string | undefined {
  return SERVER_EXPORTS.find((name) => exports.includes(name))
}

/** `base` is the shown path of the file without its extension. */
export function misplacedExportError(shown: string, base: string, name: string): ScanError {
  return new ScanError(
    "HAMUR_E1028",
    diagnostic("HAMUR_E1028", {
      shown,
      name,
      advice:
        name === "load" || name === "head"
          ? `${name} goes in ${base}.load.ts`
          : "a form calls a handler: Form action={fn}",
    }),
  )
}

/** Edit distance where swapping two neighbouring letters is one edit: `laod` is 1 from `load`. */
function distance(a: string, b: string): number {
  let before: number[] = []
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        next[j] = Math.min(next[j]!, before[j - 2]! + 1)
    }
    before = row
    row = next
  }
  return row[b.length]!
}

/** Server code in a file the build bundles for the browser, or a load file name the scan would ignore, fails. Reads exports by text and runs nothing. */
async function checkPageFiles(
  files: string[],
  fileSet: Set<string>,
  extensions: string[],
  pagesDir: string,
  rootDir: string | undefined,
): Promise<void> {
  const shown = (rel: string) => {
    const file = join(pagesDir, rel)
    return slashPath(rootDir ? relative(rootDir, file) : file)
  }
  const pageAt = (base: string) =>
    extensions.some((extension) => fileSet.has(`${base}${extension}`) && !isLoadFile(`${base}${extension}`))
  for (const rel of files) {
    const old = oldFileError(rel, shown)
    if (old) throw old
    if (isLoadFile(rel)) continue
    if (/\.load\.(?:tsx|jsx)$/.test(rel))
      throw new ScanError("HAMUR_E1029", diagnostic("HAMUR_E1029", {}), { at: shown(rel) })

    const named = /^(.+)\.([^./]+)(\.[^./]+)$/.exec(rel)
    if (
      named &&
      (extensions.includes(named[3]!) || SCRIPT_FILE.test(named[3]!)) &&
      distance(named[2]!.toLowerCase(), "load") <= 1 &&
      pageAt(named[1]!)
    ) {
      const extension = LOAD_EXTENSIONS.includes(named[3]!) ? named[3]! : ".ts"
      throw new ScanError(
        "HAMUR_E1030",
        diagnostic("HAMUR_E1030", {
          subject: `Page file ${shown(rel)}`,
          correct: shown(`${named[1]}.load${extension}`),
        }),
      )
    }

    const extension = extensions.find((candidate) => rel.endsWith(candidate))
    const exports = await exportedNames(join(pagesDir, rel))
    const slash = rel.lastIndexOf("/")
    const folderForm =
      slash !== -1 && rel.slice(slash + 1).replace(SCRIPT_FILE, "") === "load" && pageAt(rel.slice(0, slash))
    if ((folderForm || !extension) && exports.includes("load"))
      throw new ScanError("HAMUR_E1031", diagnostic("HAMUR_E1031", { file: shown(rel) }))
    const misplaced = extension ? misplacedExport(exports) : undefined
    if (misplaced) throw misplacedExportError(shown(rel), shown(rel.slice(0, -extension!.length)), misplaced)
    if (!extension) continue
    const name = (["dynamicParams", "generateStaticParams"] as const).find((candidate) => exports.includes(candidate))
    if (name) throw misplacedList(shown(rel), name, ENTRIES_ADVICE[name])
    if (rel.endsWith(MDX_EXTENSION) && exports.includes("entries"))
      throw misplacedList(
        shown(rel),
        "entries",
        `the entries of a Markdown page go in ${shown(`${rel.slice(0, -extension.length)}.load.ts`)}`,
      )
  }
}

const misplacedList = (file: string, name: string, advice: string): ScanError =>
  new ScanError("HAMUR_E1032", diagnostic("HAMUR_E1032", { file, name, advice }))

/** The suffix and folder files of the kinds the scanner reads, and the plural their build errors use. */
const BOUNDARY_KINDS = {
  error: "route boundaries",
  "not-found": "not-found components",
  pending: "pending components",
} as const
type BoundaryKind = keyof typeof BOUNDARY_KINDS
const SINGULAR: Record<BoundaryKind, string> = {
  error: "route boundary",
  "not-found": "not-found component",
  pending: "pending component",
}

interface Boundaries {
  /** The page key (`dash`) of each `<page>.<kind>.<ext>`, to its path relative to `pagesDir`. */
  suffix: Map<string, string>
  /** The folder (`dash`, `""` for the root) of each `_<kind>.<ext>`. */
  folder: Map<string, string>
}

/** The boundary files of each kind and, by folder (`dash`, `""` for the root), each `_template.<ext>`. */
type Scanned = Record<BoundaryKind, Boundaries> & { template: Map<string, string>; meta: Map<string, string> }

const dirOf = (rel: string) => (rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")) : "")
const isBoundaryKind = (suffix: string): suffix is BoundaryKind => Object.hasOwn(BOUNDARY_KINDS, suffix)

/** The route boundaries, not-found components and pending components of the scan, and the build errors of the suffix and folder files of every kind. */
function routeBoundaries(
  files: string[],
  underscored: string[],
  fileSet: Set<string>,
  byLength: string[],
  pagesDir: string,
  rootDir: string | undefined,
  pageExtensions = byLength,
): Scanned {
  const shown = (rel: string) => {
    const file = join(pagesDir, rel)
    return slashPath(rootDir ? relative(rootDir, file) : file)
  }
  const extensionOf = (rel: string) => byLength.find((ext) => rel.endsWith(ext) && !isLoadFile(rel))
  const pageAt = (base: string) =>
    pageExtensions.some(
      (ext) =>
        fileSet.has(`${base}${ext}`) && !isLoadFile(`${base}${ext}`) && !/\.(?:error|not-found|pending)$/.test(base),
    )
  const found: Scanned = {
    error: { suffix: new Map(), folder: new Map() },
    "not-found": { suffix: new Map(), folder: new Map() },
    pending: { suffix: new Map(), folder: new Map() },
    template: new Map(),
    meta: new Map(),
  }

  for (const rel of files) {
    const extension = extensionOf(rel)
    if (!extension) continue
    const base = rel.slice(0, -extension.length)
    const named = /^(.+)\.([^./]+)$/.exec(base)
    if (!named) continue
    const [, page, suffix] = named as unknown as [string, string, string]
    if (isBoundaryKind(suffix)) {
      if (!pageAt(page)) {
        const path = buildPage(rel, extension, pagesDir, undefined).path
        throw new ScanError(
          "HAMUR_E1033",
          diagnostic("HAMUR_E1033", {
            file: shown(rel),
            kind: SINGULAR[suffix],
            page: shown(page),
            path,
            other: shown(`${page}[.]${suffix}${extension}`),
          }),
        )
      }
      const other = found[suffix].suffix.get(page)
      if (other)
        throw new ScanError(
          "HAMUR_E1034",
          diagnostic("HAMUR_E1034", {
            kind: BOUNDARY_KINDS[suffix],
            place: shown(page),
            first: shown(other),
            second: shown(rel),
          }),
        )
      found[suffix].suffix.set(page, rel)
      continue
    }
    const lower = suffix.toLowerCase()
    const near = CONVENTION_KINDS.includes(lower)
      ? undefined
      : CONVENTION_KINDS.find((kind) => distance(lower, kind) <= 1)
    if (near && pageAt(page))
      throw new ScanError(
        "HAMUR_E1030",
        diagnostic("HAMUR_E1030", { subject: shown(rel), correct: shown(`${page}.${near}${extension}`) }),
      )
  }

  for (const rel of [...underscored].sort()) {
    const slash = rel.lastIndexOf("/")
    const name = rel.slice(slash + 1)
    const extension = extensionOf(name) ?? SCRIPT_FILE.exec(name)?.[0]
    if (!extension) continue
    const kind = name.slice(1, -extension.length)
    if (isBoundaryKind(kind) && extensionOf(name)) {
      const folder = dirOf(rel)
      const other = found[kind].folder.get(folder)
      if (other)
        throw new ScanError(
          "HAMUR_E1034",
          diagnostic("HAMUR_E1034", {
            kind: BOUNDARY_KINDS[kind],
            place: `the folder ${shown(folder)}`,
            first: shown(other),
            second: shown(rel),
          }),
        )
      found[kind].folder.set(folder, rel)
      continue
    }
    if (kind === "template" && extensionOf(name)) {
      const folder = dirOf(rel)
      const other = found.template.get(folder)
      if (other)
        throw new ScanError(
          "HAMUR_E1035",
          diagnostic("HAMUR_E1035", { folder: shown(folder), first: shown(other), second: shown(rel) }),
        )
      found.template.set(folder, rel)
      continue
    }
    if (kind === "meta") {
      if (!LOAD_EXTENSIONS.includes(extension))
        throw new ScanError(
          "HAMUR_E1036",
          diagnostic("HAMUR_E1036", {
            list: LOAD_EXTENSIONS.slice(0, -1).join(", "),
            last: String(LOAD_EXTENSIONS.at(-1)),
          }),
          { at: shown(rel) },
        )
      const folder = dirOf(rel)
      const other = found.meta.get(folder)
      if (other)
        throw new ScanError(
          "HAMUR_E1037",
          diagnostic("HAMUR_E1037", { folder: shown(folder), first: shown(other), second: shown(rel) }),
        )
      found.meta.set(folder, rel)
      continue
    }
    if (kind === "loading" && extensionOf(name))
      throw new ScanError(
        "HAMUR_E1038",
        diagnostic("HAMUR_E1038", { pending: shown(`${rel.slice(0, slash + 1)}_pending${extension}`) }),
        { at: shown(rel) },
      )
    if (kind === "layout" && slash !== -1 && extensionOf(name)) {
      const folder = dirOf(rel)
      const leaf = folder.slice(folder.lastIndexOf("/") + 1)
      const group = GROUP_SEGMENT.test(leaf)
        ? ""
        : `, or ${shown(`${folder.slice(0, folder.length - leaf.length)}(${leaf})`)}${extension} for a group`
      throw new ScanError(
        "HAMUR_E1039",
        diagnostic("HAMUR_E1039", { owner: shown(folder), extension: String(extension), group }),
        {
          at: shown(rel),
        },
      )
    }
    if (FOLDER_FILES.includes(kind.toLowerCase())) continue
    const near = FOLDER_FILES.find((candidate) => distance(kind.toLowerCase(), candidate) <= 1)
    if (near)
      throw new ScanError(
        "HAMUR_E1030",
        diagnostic("HAMUR_E1030", {
          subject: shown(rel),
          correct: shown(`${rel.slice(0, slash + 1)}_${near}${extension}`),
        }),
      )
  }
  return found
}

/** The nearest file of one kind covering the page `key`: its own, its folder's, the parent page's, the parent folder's, … up to `app/pages/_<kind>`. */
function coveringBoundary(key: string, { suffix, folder }: Boundaries): string | undefined {
  const own = suffix.get(key)
  if (own) return own
  return coveringBelow(dirOf(key), { suffix, folder })
}

/** The nearest file of one kind covering the routes whose page files sit in the folder `dir`. */
function coveringBelow(dir: string, { suffix, folder }: Boundaries): string | undefined {
  for (; ; dir = dirOf(dir)) {
    const inFolder = folder.get(dir)
    if (inFolder) return inFolder
    if (dir === "") return undefined
    const ofPage = suffix.get(dir)
    if (ofPage) return ofPage
  }
}

/** The folders from `app/pages/` (`""`) down to the one holding the page `key`, those strictly below the folder of its parent page `parentKey` only. */
function foldersBelow(key: string, parentKey: string | undefined): string[] {
  const segments = dirOf(key).split("/").filter(Boolean)
  const folders = ["", ...segments.map((_, index) => segments.slice(0, index + 1).join("/"))]
  return parentKey === undefined ? folders : folders.slice(dirOf(parentKey).split("/").filter(Boolean).length + 1)
}

/** `app/pages/_not-found.<ext>` of `pagesDir`, which answers a URL no page matches; the scan has already failed on two of them. */
export async function scanRootNotFound({
  pagesDir,
  extensions,
}: Pick<ScanPagesOptions, "pagesDir" | "extensions">): Promise<string | undefined> {
  for (const extension of extensions) {
    const file = join(pagesDir, `_not-found${extension}`)
    if (await Bun.file(file).exists()) return file
  }
  return undefined
}

/**
 * The checks of a scan over a table put together after it (several pages directories, `app/routes.ts`): each pattern,
 * duplicate paths of the main tree, then duplicate names. With `fresh`, only a pair holding one of those records fails; `label` starts each message.
 */
export function checkRouteTable(
  routes: RouteRecord[],
  { fresh, label }: { fresh?: ReadonlySet<RouteRecord>; label?: string } = {},
): void {
  const counts = (record: RouteRecord) => !fresh || fresh.has(record)
  const entries: Array<{ record: RouteRecord; path: string; shape: string; from?: string; ancestors: RouteRecord[] }> =
    []
  const all: RouteRecord[] = []
  const walk = (records: RouteRecord[], ancestors: RouteRecord[] | undefined) => {
    for (const record of records) {
      const paths = [record.path, ...(record.aliases ?? [])]
      if (counts(record)) {
        for (const path of paths) {
          checkOptional(path, record.file, label)
          try {
            parsePagePath(path)
          } catch (error) {
            if (error instanceof InvalidPatternError)
              throw new ScanError(
                "HAMUR_E1040",
                diagnostic("HAMUR_E1040", { file: record.file, reason: error.message }),
                {
                  at: label,
                },
              )
            throw error
          }
        }
      }
      all.push(record)
      if (ancestors && !record.pathless)
        paths.forEach((written, index) =>
          expandOptional(written).forEach((path) =>
            entries.push({
              record,
              path,
              shape: shapeOf(path, record.matchers),
              ...(index ? { from: "meta.alias" } : {}),
              ancestors,
            }),
          ),
        )
      walk(record.children, ancestors && [...ancestors, record])
      for (const slot of Object.values(record.slots ?? {})) {
        walk(slot.routes, undefined)
        walk(slot.intercepts, undefined)
      }
    }
  }
  walk(routes, [])
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i]!
      const b = entries[j]!
      if (
        a.shape !== b.shape ||
        a.ancestors.includes(b.record) ||
        b.ancestors.includes(a.record) ||
        !(counts(a.record) || counts(b.record))
      )
        continue
      const shown = (entry: typeof a) => (entry.from ? `${entry.record.file} (${entry.from})` : entry.record.file)
      throw new ScanError(
        "HAMUR_E1043",
        diagnostic("HAMUR_E1043", {
          path: a.path === b.path ? a.path : `${a.path} and ${b.path}`,
          first: shown(a),
          second: shown(b),
        }),
        { at: label },
      )
    }
  }
  const named = new Map<string, RouteRecord>()
  for (const record of all) {
    const clash = named.get(record.name)
    if (clash && (counts(clash) || counts(record)))
      throw new ScanError(
        "HAMUR_E1046",
        diagnostic("HAMUR_E1046", { name: record.name, first: clash.file, second: record.file }),
        {
          at: label,
        },
      )
    named.set(record.name, record)
  }
}

export async function scanPages({
  pagesDir,
  extensions,
  rootDir,
  paramsDirs = [join(pagesDir, "..", "params")],
  ignore = NO_IGNORE,
  markdown = false,
}: ScanPagesOptions): Promise<RouteRecord[]> {
  const underscored: string[] = []
  const files = await listFiles(pagesDir, "", underscored, ignore)
  const fileSet = new Set(files)
  const pageExtensions = markdown
    ? [...extensions, ...[MARKDOWN_EXTENSION, MDX_EXTENSION].filter((extension) => !extensions.includes(extension))]
    : extensions
  await checkPageFiles(files, fileSet, pageExtensions, pagesDir, rootDir)
  const conventions = [...extensions].sort((a, b) => b.length - a.length)
  const byLength = [...pageExtensions].sort((a, b) => b.length - a.length)
  checkSlots(files, fileSet, byLength, pagesDir, rootDir)
  const boundaries = routeBoundaries(files, underscored, fileSet, conventions, pagesDir, rootDir, byLength)
  for (const rel of boundaries.meta.values())
    await checkFolderConfig(
      join(pagesDir, rel),
      slashPath(rootDir ? relative(rootDir, join(pagesDir, rel)) : join(pagesDir, rel)),
    )
  const boundaryFiles = new Set([
    ...boundaries.error.suffix.values(),
    ...boundaries["not-found"].suffix.values(),
    ...boundaries.pending.suffix.values(),
  ])
  const misplaced = async (rel: string) => {
    if ((await exportedNames(join(pagesDir, rel))).includes("entries"))
      throw misplacedList(
        slashPath(rootDir ? relative(rootDir, join(pagesDir, rel)) : join(pagesDir, rel)),
        "entries",
        "only a page lists its paths",
      )
  }
  for (const rel of [
    ...boundaries.error.folder.values(),
    ...boundaries["not-found"].folder.values(),
    ...boundaries.pending.folder.values(),
    ...boundaries.template.values(),
  ])
    await misplaced(rel)
  const claimed = new Set<string>()
  const pages: Page[] = []
  const slotDefaults: Array<{ owner: string; name: string; rel: string }> = []

  for (const rel of files) {
    const extension = byLength.find((ext) => rel.endsWith(ext) && !isLoadFile(rel))
    if (!extension) continue
    const fallback = boundaryFiles.has(rel) ? undefined : slotDefaultOf(rel, extension)
    if (fallback || boundaryFiles.has(rel)) await misplaced(rel)
    if (boundaryFiles.has(rel)) continue
    if (fallback) {
      slotDefaults.push({ ...fallback, rel })
      continue
    }
    const base = rel.slice(0, -extension.length)
    const load = loadFileOf(base, fileSet)
    if (load) claimed.add(load)
    pages.push(buildPage(rel, extension, pagesDir, load ? join(pagesDir, load) : undefined))
  }

  const matchers = new Set((await scanParams({ paramsDirs, rootDir })).map((entry) => entry.name))
  for (const page of pages) {
    for (const matcher of Object.values(page.matchers ?? {})) {
      if (matchers.has(matcher)) continue
      const shown = (file: string) => slashPath(rootDir ? relative(rootDir, file) : file)
      throw new ScanError(
        "HAMUR_E1041",
        diagnostic("HAMUR_E1041", {
          matcher,
          file: shown(page.file),
          expected: shown(join(paramsDirs[0]!, `${matcher}.ts`)),
        }),
      )
    }
  }

  for (const rel of files) {
    const orphan = claimed.has(rel)
      ? undefined
      : orphanError(rel, slashPath(rootDir ? relative(rootDir, join(pagesDir, rel)) : join(pagesDir, rel)))
    if (orphan) throw orphan
  }

  for (const page of pages) {
    if (!page.pathless || files.some((rel) => rel.startsWith(`${page.key}/`))) continue
    const shown = (file: string) => slashPath(rootDir ? relative(rootDir, file) : file)
    throw new ScanError(
      "HAMUR_E1042",
      diagnostic("HAMUR_E1042", { file: shown(page.file), folder: shown(join(pagesDir, page.key)) }),
    )
  }

  await readPageLiterals(pages, rootDir)

  const owners = new Map(pages.filter((page) => !page.slot).map((page) => [page.key, page]))
  for (const page of pages) {
    if (page.slot)
      page.name = `${owners.get(page.slot.owner)!.name}@${page.slot.name}${page.slot.rest ? `-${page.slot.rest}` : ""}`
  }

  const entries = pages.flatMap((page) =>
    page.pathless
      ? []
      : [
          ...expandOptional(page.path).map((path) => ({
            page,
            path,
            shape: path === page.path ? page.shape : shapeOf(path, page.matchers),
            from: undefined as string | undefined,
          })),
          ...(page.literals?.alias ?? []).flatMap(expandOptional).map((path) => ({
            page,
            path,
            shape: shapeOf(path, page.matchers),
            from: "meta.alias",
          })),
        ],
  )
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const a = entries[i]!
      const b = entries[j]!
      if (a.shape === b.shape && scopeOf(a.page) === scopeOf(b.page) && !isNestedIndex(a.page, b.page)) {
        const named = (entry: typeof a) => {
          const key = entry.from ?? (entry.page.literals?.path === undefined ? undefined : "meta.path")
          return key ? `${entry.page.file} (${key})` : entry.page.file
        }
        throw new ScanError(
          "HAMUR_E1043",
          diagnostic("HAMUR_E1043", {
            path: a.path === b.path ? a.path : `${a.path} and ${b.path}`,
            first: named(a),
            second: named(b),
          }),
        )
      }
    }
  }

  for (const { page, shape } of entries) {
    if (!page.slot) continue
    const shown = (file: string) => slashPath(rootDir ? relative(rootDir, file) : file)
    if (page.intercept) {
      if (entries.some((entry) => !entry.page.slot && entry.shape === shape)) continue
      throw new ScanError("HAMUR_E1044", diagnostic("HAMUR_E1044", { file: shown(page.file), path: page.path }))
    }
    const owner = page.slot.owner
    if (
      entries.some(
        (entry) =>
          !entry.page.slot &&
          entry.shape === shape &&
          (entry.page.key === owner || entry.page.key.startsWith(`${owner}/`)),
      )
    )
      continue
    throw new ScanError("HAMUR_E1045", diagnostic("HAMUR_E1045", { file: shown(page.file), path: page.path }))
  }

  metadataNames(pages, rootDir)

  const records = new Map<Page, RouteRecord>()
  const parentOf = new Map<Page, Page>()
  const named = new Map<string, Page>()
  const names = new Map<Page, string>()
  const leaves = new Map<Page, false | string>()
  for (const page of pages) {
    let parent: Page | undefined
    for (const candidate of pages) {
      if (candidate === page || scopeOf(candidate) !== scopeOf(page) || !page.key.startsWith(`${candidate.key}/`))
        continue
      if (!parent || candidate.key.length > parent.key.length) parent = candidate
    }
    if (parent) parentOf.set(page, parent)
  }
  const shown = (file: string) => slashPath(rootDir ? relative(rootDir, file) : file)
  for (const page of pages) {
    let name = page.name
    if (!page.pathless && page.key.endsWith("/index")) {
      for (let ancestor = parentOf.get(page); ancestor; ancestor = parentOf.get(ancestor)) {
        if (!ancestor.pathless && ancestor.name === name) name = `${name}-index`
      }
    }
    const clash = named.get(name)
    if (clash)
      throw new ScanError("HAMUR_E1046", diagnostic("HAMUR_E1046", { name, first: clash.file, second: page.file }))
    named.set(name, page)
    names.set(page, name)
    const parents = parentsOf(page.file, await Bun.file(page.file).text(), shown(page.file))
    if (parents === false || typeof parents === "string") leaves.set(page, parents)
  }
  /** The parent page the record of `page` sits under, once `meta.parents` of it and of its parents is followed. */
  const keptParent = (page: Page): Page | undefined => {
    const value = leaves.get(page)
    const parent = value === false ? undefined : parentOf.get(page)
    if (value === undefined || value === false) return parent
    const above: Page[] = []
    for (let at = parent; at; at = keptParent(at)) above.unshift(at)
    const found = above.find((candidate) => names.get(candidate) === value)
    if (found) return found
    throw new ScanError(
      "HAMUR_E1487",
      diagnostic("HAMUR_E1487", {
        value: JSON.stringify(value),
        shown: shown(page.file),
        parents: above.map((candidate) => JSON.stringify(names.get(candidate))).join(", ") || "it has no parents",
      }),
    )
  }
  for (const page of pages) {
    const name = names.get(page)!
    const error = coveringBoundary(page.key, boundaries.error)
    const notFound = coveringBoundary(page.key, boundaries["not-found"])
    const pending = coveringBoundary(page.key, boundaries.pending)
    const template = boundaries.template.get(dirOf(page.key))
    const parents = leaves.get(page)
    const kept = keptParent(page)
    if (parents !== undefined) {
      for (let ancestor = parentOf.get(page); ancestor && ancestor !== kept; ancestor = parentOf.get(ancestor)) {
        if (!ancestor.pathless && indexOf(ancestor, page))
          throw new ScanError(
            "HAMUR_E1047",
            diagnostic("HAMUR_E1047", {
              file: shown(page.file),
              value: JSON.stringify(parents),
              ancestor: shown(ancestor.file),
              path: page.path,
            }),
          )
      }
    }
    const folderConfig = foldersBelow(page.key, kept?.key)
      .flatMap((dir) => boundaries.meta.get(dir) ?? [])
      .map((rel) => join(pagesDir, rel))
    const fields: Awaited<ReturnType<typeof loadFields>> = page.loader ? await loadFields(page.loader, rootDir) : {}
    if (fields.entries && !fields.searchKeys && !/[:*]/.test(page.path.replace(/\\[\s\S]/g, "")))
      throw new ScanError(
        "HAMUR_E1048",
        diagnostic("HAMUR_E1048", { file: shown(page.loader!), path: page.path, lacks: "no searchKeys" }),
      )
    const keyedParam = fields.entries
      ? fields.searchKeys?.find((key) => paramsOfSegments(parsePagePath(page.path)).includes(key))
      : undefined
    if (keyedParam !== undefined)
      throw new ScanError(
        "HAMUR_E1361",
        diagnostic("HAMUR_E1361", {
          file: shown(page.loader!),
          clash: `"${keyedParam}" is a param of ${page.path} and a key of searchKeys`,
        }),
      )
    const record: RouteRecord = {
      name,
      path: page.path,
      file: page.file,
      ...fields,
      ...(fields.fixedParams ? { refusalNeeds: await refusalNeedsOf(page.file, page.loader) } : {}),
      ...(error ? { error: join(pagesDir, error) } : {}),
      ...(notFound ? { notFound: join(pagesDir, notFound) } : {}),
      ...(pending ? { pending: join(pagesDir, pending) } : {}),
      ...(template ? { template: join(pagesDir, template) } : {}),
      ...(folderConfig.length ? { folderConfig } : {}),
      ...(page.pathless ? { pathless: true as const } : {}),
      ...(page.groups.length ? { groups: page.groups } : {}),
      ...(parents === undefined ? {} : { parents }),
      ...(page.matchers ? { matchers: page.matchers } : {}),
      ...(page.intercept ? { intercept: page.intercept.kind } : {}),
      ...(page.literals?.alias?.length ? { aliases: page.literals.alias } : {}),
      ...(page.literals?.redirect ? { redirect: page.literals.redirect } : {}),
      ...(page.literals?.rules ? { rules: page.literals.rules } : {}),
      ...(page.literals?.serverOnly ? { serverOnly: true as const } : {}),
      ...(page.literals?.hydrate ? { hydrate: page.literals.hydrate } : {}),
      ...(page.literals?.title !== undefined ? { title: page.literals.title } : {}),
      children: [],
    }
    setReadLiterals(record, { ...page.literals, ...(parents === undefined ? {} : { parents }) })
    records.set(page, record)
  }
  for (const parent of new Set(parentOf.values())) {
    const below = coveringBelow(parent.key, boundaries["not-found"])
    if (below) records.get(parent)!.outletNotFound = join(pagesDir, below)
  }

  const slotOf = (owner: string, name: string): RouteSlot => {
    const record = records.get(owners.get(owner)!)!
    return ((record.slots ??= {})[name] ??= { routes: [], intercepts: [] })
  }
  const roots: RouteRecord[] = []
  for (const page of pages) {
    const parent = keptParent(page)
    const slot = page.slot && slotOf(page.slot.owner, page.slot.name)
    ;(parent ? records.get(parent)!.children : slot ? (page.intercept ? slot.intercepts : slot.routes) : roots).push(
      records.get(page)!,
    )
  }
  for (const { owner, name, rel } of slotDefaults) slotOf(owner, name).default = join(pagesDir, rel)
  return roots
}
