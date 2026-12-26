import { extname, posix } from "node:path"
import {
  applyEdits,
  closing,
  findCalls,
  members,
  parseImports,
  type Edit,
  type ImportStatement,
} from "../../build/source-scan.ts"
import { isPlainObject } from "../../shared/merge.ts"
import { suggest } from "../../shared/suggest.ts"
import { exportsOf, sourceFile, specifierQuotes } from "./engine.ts"
import {
  capital,
  code,
  CONTINUES_AFTER,
  CONTINUES_BEFORE,
  declarationAt,
  exported,
  importedFrom,
  imports,
  namesOf,
  namesUseData,
  topLevel,
  used,
  withoutImports,
} from "./next.ts"
import { HANDLER_ADDRESS } from "./load-body.ts"
import { MENU_READER } from "./qwik-menu.ts"
import { pageRead } from "./page-read.ts"
import { attributesAt, qwikLinkHref, visible } from "./renames.ts"
import { ENDPOINT_METHODS, lift, routeOf } from "./sveltekit.ts"
import type { FixResult, MigrationRow, MigrationSource, SourceFile } from "./types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const QWIK = "@hamur/adapter-qwik"
const SERVER = "hamur/server"
const ROUTER = "@qwik.dev/router"
const SPECIFIERS = /^(?:@qwik\.dev\/router(?:\/.*)?|@qwik-router-config|~\/.*)$/
const OWNED = /^(?:@qwik\.dev\/(?:router|core)|@qwik-router-config)(?:\/|$)|^@qwik-router-config$/
const MIGRATE_V2 = "bunx @qwik.dev/core@2.0.0-rc.6 migrate-v2"

const regExp = (name: string): string => name.replace(/\$/g, "\\$")

const PAGE_FILE = /^src\/routes\/(?:(.+)\/)?index\.[jt]sx$/
const NOT_FOUND_FILE = /^src\/routes\/(?:.+\/)?404\.[jt]sx$/
const LAYOUT_FILE = /^src\/routes\/(?:.+\/)?layout\.[jt]sx$/
const PLUGIN_FILE = /^src\/routes\/(?:(.+)\/)?(plugin[^/]*)$/
const BESIDE_ROUTE = /^src\/routes\/(?:(.+)\/)?([^/]+)\.([jt]sx|mdx?)$/
const V1_ERRORS = "src/routes/plugin@000-v1-errors.ts"
const V1_PROBE = /(?<![\w$.])export\s+const\s+useV1NavigationProbe\s*=\s*/
const REQUEST_EXPORTS = ["onRequest", ...ENDPOINT_METHODS.map((method) => `on${capital(method.toLowerCase())}`)]
const FOLDER_FILES = ["error", "not-found", "pending", "template", "meta", "loading", "layout"]
const ENDPOINT_FILE = /^src\/routes\/(?:(.+)\/)?index\.[jt]s$/
const MARKDOWN_INDEX = /^src\/routes\/(?:.+\/)?index\.md$/
const PROVIDER = /providerImportSource\s*:\s*(["'])(.+?)\1/
const VITE_CONFIG = /^vite\.config\.[cm]?[jt]s$/
const SCRIPT_EXTENSIONS = [".tsx", ".ts", ".jsx", ".js", ".mts", ".mjs"]

const leaving =
  (at: number) =>
  (reason: string): FixResult => ({ edits: [], left: [{ at, reason }] })

/** A file row of `src/routes/` at its root and below it, `same` when it moves and `manual` when `--write` leaves it. */
function routes(
  name: string,
  hamur: { root: string; below: string },
  options: { note?: string; to?: { root: string; below: string }; transform?: string } = {},
): MigrationRow[] {
  const { note, to, transform } = options
  return (["root", "below"] as const).map((place): MigrationRow => {
    const row: MigrationRow = {
      match: { kind: "file", glob: place === "root" ? `src/routes/${name}` : `src/routes/**/${name}` },
      hamur: code(hamur[place]),
      status: note === undefined ? "same" : "manual",
    }
    if (note !== undefined) row.note = note
    if (to) row.rewrite = { kind: "move", to: to[place] }
    else if (transform) row.rewrite = { kind: "transform", name: transform }
    return row
  })
}

const moveTo = (to: { root: string; below: string }): [{ root: string; below: string }, { to: typeof to }] => [
  to,
  { to },
]

/** The `import` of `name` from `from` that a file holds, with its local name. */
function binding(file: SourceFile, from: string, name: string) {
  for (const statement of parseImports(file.source, file.masked)) {
    if (statement.specifier !== from) continue
    const found = statement.bindings.find((candidate) => candidate.imported === name && candidate.kind === "named")
    if (found) return { statement, local: found.local }
  }
  return undefined
}

/** `<Slot />` of a moved layout becomes `<Outlet />`; a `<Slot name="…">` stays. */
function layoutSlot(file: SourceFile): FixResult {
  const { source, masked } = file
  const found = binding(file, "@qwik.dev/core", "Slot")
  if (!found) return { edits: [], left: [] }
  const { statement, local } = found
  const leave = leaving(statement.start)
  if (!LAYOUT_FILE.test(file.path))
    return leave("`Slot` projects the children of a component; a component of Hamur keeps it")
  const edits: Edit[] = []
  for (const tag of source.matchAll(new RegExp(`<${regExp(local)}\\s*/>`, "g")))
    if (visible(file, tag.index)) edits.push({ start: tag.index, end: tag.index + tag[0].length, text: "<Outlet />" })
  if (!edits.length) return leave("`Slot` with a name or children; render `Outlet` by hand")
  const rest = withoutImports(masked, parseImports(source, masked))
  const remaining = [...rest.matchAll(new RegExp(`(?<![\\w$.])${regExp(local)}(?![\\w$])`, "g"))].length - edits.length
  return {
    edits,
    left: [],
    imports: [{ from: QWIK, name: "Outlet" }],
    unused: remaining > 0 ? [] : [{ at: statement.start, name: local }],
  }
}

/** `~/…` of an import, an `export … from` or an `import()` becomes `#app/…`. */
function tilde(file: SourceFile): FixResult {
  const result: FixResult = { edits: [], left: [] }
  for (const quote of specifierQuotes(file))
    if (file.source.startsWith("~/", quote + 1)) result.edits.push({ start: quote + 1, end: quote + 3, text: "#app/" })
  return result
}

const lines = (text: string): string => text.replace(/[^\n]/g, " ")

/** The whole lines of `start`–`end`, and one blank line after them. */
function statementLines(source: string, start: number, end: number): { start: number; end: number } {
  const from = source.lastIndexOf("\n", start - 1) + 1
  const eol = source.indexOf("\n", end)
  const to = eol === -1 ? source.length : eol + 1
  const first = /^[ \t]*$/.test(source.slice(from, start)) ? from : start
  if (first !== from || !/^[ \t]*(?:\/\/.*)?\r?\n?$/.test(source.slice(end, to)))
    return { start: first, end: end + /^[ \t]*/.exec(source.slice(end))![0].length }
  const blank = /^[ \t]*\r?\n/.exec(source.slice(to))
  const stop = to + (blank?.[0].length ?? 0)
  return {
    start: stop >= source.length && source.slice(0, from).endsWith("\n\n") ? from - 1 : from,
    end: stop,
  }
}

/** `export const useV1NavigationProbe = routeLoader$(() => null)`, which Qwik's `migrate-v2` writes for Qwik Router's own navigation, as the edit that removes it. */
function v1Probe(file: SourceFile, local: string): { edit: Edit; call: number } | undefined {
  const { source, masked } = file
  const found = V1_PROBE.exec(masked)
  if (!found) return undefined
  const call = findCalls(masked, [regExp(local)]).find((each) => each.start === found.index + found[0].length)
  if (!call || !/^\(\s*\)\s*=>\s*null$/.test(masked.slice(call.open + 1, call.close).trim())) return undefined
  let end = call.close + 1
  if (source[end] === ";") end++
  return { edit: { ...statementLines(source, found.index, end), text: "" }, call: call.start }
}

/** The `routeLoader$` of a page becomes a `GET` handler of `server/pages/`, the page names it in its `reads`, and `useX()` is the value of that read. */
function routeLoader(file: SourceFile): FixResult {
  const { source, masked, path } = file
  const found = binding(file, ROUTER, "routeLoader$")
  const at = found?.statement.start ?? 0
  const leave = leaving(at)
  if (!found) return leave("`routeLoader$` is not imported by name; write the handler by hand")
  const { statement, local } = found
  const probe = v1Probe(file, local)
  const calls = findCalls(masked, [regExp(local)]).filter((each) => each.start !== probe?.call)
  if (probe && !calls.length) return { edits: [probe.edit], left: [], unused: [{ at: statement.start, name: local }] }
  const folder = PAGE_FILE.exec(path)?.[1]
  if (!PAGE_FILE.test(path))
    return leave(
      "a loader of a layout or of another file; write a `GET` handler and name it in the `reads` of the layout or of each page by hand",
    )
  if (calls.length !== 1) return leave("more than one `routeLoader$` in the file; move each to a handler by hand")
  const call = calls[0]!
  if (/(?<![\w$])import\.meta\.glob\b/.test(masked.slice(call.open, call.close)))
    return leave(
      "the loader reads `import.meta.glob`, whose paths are relative to the page and which, for `.mdx` files, pulls every page into the handler; write the handler by hand",
    )
  const taken = namesUseData(source, masked)
  if (taken) return leave(taken)
  const declaration = /(?<![\w$.])export\s+const\s+([A-Za-z_$][\w$]*)\s*(?::[^=]+)?=\s*$/.exec(
    masked.slice(0, call.start),
  )
  if (!declaration) return leave("`routeLoader$` is not the value of an exported `const`; move it to a handler by hand")
  const name = declaration[1]!
  const page = folder === undefined ? "index" : `${folder}/index`
  const handler = `load${(folder ?? "index")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map(capital)
    .join("")}`
  const serverPath = `server/pages/${page}.ts`
  const derived = `${source.slice(0, call.start)}${lines(source.slice(call.start, call.open + 1))}${source.slice(call.open + 1, call.close)} ${source.slice(call.close + 1)}`
  const loader = sourceFile(path, derived)
  const lifted = lift(loader, name, ["params"], serverPath, OWNED)
  if (typeof lifted === "string") return leave(lifted)
  const edits: Edit[] = []
  const uses = findCalls(masked, [regExp(name)])
  for (const use of uses) {
    if (use.start > declaration.index && use.start < call.close) continue
    if (masked.slice(use.open + 1, use.close).trim() !== "")
      return leave(`\`${name}\` is called with arguments; read the data with \`useData(reads)\` by hand`)
    edits.push({ start: use.start, end: use.close + 1, text: "useData()" })
  }
  const named = [
    ...withoutImports(masked, parseImports(source, masked)).matchAll(
      new RegExp(`(?<![\\w$.])${regExp(name)}(?![\\w$])`, "g"),
    ),
  ]
  // Only the reads of a `head` that is rewritten go with the loader; another keeps it in use.
  const moved = head(file)
  const cut = moved.left.length ? undefined : moved.edits[0]
  const asked = cut
    ? [...masked.slice(cut.start, cut.end).matchAll(new RegExp(`resolveValue\\s*\\(\\s*${regExp(name)}\\s*\\)`, "g"))]
        .length
    : 0
  if (named.length - asked !== uses.length + 1)
    return leave(`\`${name}\` is used other than as \`${name}()\`; read the data with \`useData(reads)\` by hand`)
  let end = call.close + 1
  if (source[end] === ";") end++
  edits.push({ ...statementLines(source, declaration.index, end), text: "" })
  if (probe) edits.push(probe.edit)
  const without = masked.slice(0, declaration.index) + lines(masked.slice(declaration.index, end)) + masked.slice(end)
  const rest = withoutImports(without, parseImports(source, masked))
  const unused: Array<{ at: number; name?: string }> = [{ at: statement.start, name: local }]
  for (const other of parseImports(source, masked)) {
    if (other === statement) continue
    for (const imported of namesOf(source, other))
      if (used(masked.slice(declaration.index, end), imported) && !used(rest, imported))
        unused.push({ at: other.start, name: imported })
  }
  const copied = [...new Set(lifted.copied.map((line) => line.replace(/(from\s*["'])~\//, "$1#app/")))]
  const body = lifted.text.replace(/^(const [\w$]+\s*(?::[^=]+)?=)\s+/, "$1 ").replace(/[\s;]+$/, ";")
  const serverText = `${[`import { defineHandler } from "${SERVER}";`, ...copied].join("\n")}\n\n${body}\n\nexport const ${handler} = defineHandler({ method: "GET", handler: ${name} });\n`
  const shown = pageRead({
    path,
    page: `${page}${extname(path)}`,
    library: "qwik",
    handler,
    masked: loader.masked,
    declaration: declarationAt(loader.masked, exportsOf(loader.masked).find((entry) => entry.name === name)!.at, name)!,
    like: serverText,
    joinsRest: true,
  })
  if (typeof shown === "string") return leave(shown)
  return {
    edits,
    left: [],
    imports: [{ from: QWIK, name: "useData" }],
    unused,
    files: [{ path: serverPath, text: serverText, door: [handler] }],
    page: shown,
    note: HANDLER_ADDRESS,
  }
}

const HEAD_KEYS: Record<string, string> = { links: "link", scripts: "script", styles: "style" }

/** The edits that rename `links`, `scripts` and `styles` of the head object at `open`, or the reason it is left. */
function headKeys(masked: string, open: number, close: number): Edit[] | string {
  const edits: Edit[] = []
  for (const member of members(masked, open, close)) {
    const key = /^\s*([A-Za-z_$][\w$]*)\s*:/.exec(masked.slice(member.start, member.end))
    if (!key) return "`head` has a spread or a computed key; write `meta.head` by hand"
    if (key[1] === "frontmatter") return "`frontmatter` of `head` has no counterpart; remove it by hand"
    const to = HEAD_KEYS[key[1]!]
    if (to) {
      const start = member.start + key[0].indexOf(key[1]!)
      edits.push({ start, end: start + key[1]!.length, text: to })
    }
  }
  return edits
}

const DEFAULT_COMPONENT = /(?<![\w$.])export\s+default\s+component\$\s*(\(\s*(?:async\s*)?\(\s*\)\s*=>\s*)(?=[{(<])/

/** `export const head = ({ resolveValue }) => …` becomes `useHead(() => …)` at the start of the default component, `resolveValue(useX)` read as the data of the page; the object `head` of a not-found component becomes `useHead({ … })`. */
function headFunction(file: SourceFile, found: RegExpExecArray, open: number): FixResult {
  const { source, masked } = file
  const leave = leaving(found.index)
  const object = masked[open] === "{"
  const paramsClose = object ? -1 : masked[open] === "(" ? closing(masked, open) : -1
  const arrow = paramsClose === -1 ? undefined : /^\s*=>\s*/.exec(masked.slice(paramsClose + 1))
  if (!object && !arrow)
    return leave("`head` is not an arrow function written in place; write `useHead(() => …)` by hand")
  const bodyAt = object ? open : paramsClose + 1 + arrow![0].length
  if (masked[bodyAt] !== "(" && masked[bodyAt] !== "{")
    return leave("the body of `head` is an expression without parentheses; write `useHead(() => …)` by hand")
  const bodyClose = closing(masked, bodyAt)
  if (bodyClose === -1) return leave("`head` is not written in place; write `useHead(() => …)` by hand")
  let end = bodyClose + 1
  if (source[end] === ";") end++
  const params = object ? "" : masked.slice(open + 1, paramsClose).trim()
  let names: string[] = []
  if (params) {
    const destructured = /^\{([^{}]*)\}$/.exec(params)
    if (!destructured) return leave("`head` takes its argument whole; write `useHead(() => …)` by hand")
    names = destructured[1]!
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean)
  }
  const other = names.find((name) => name !== "resolveValue")
  if (other !== undefined)
    return leave(`\`head\` reads \`${other}\` of its argument; write \`useHead(() => …)\` with \`useRoute()\` by hand`)
  const insert = DEFAULT_COMPONENT.exec(masked)
  if (!insert) return leave("the default export is not `component$(() => { … })`; write `useHead(() => …)` by hand")
  const componentAt = insert.index + insert[0].length
  const callClose = closing(masked, componentAt - insert[1]!.length)
  const componentClose =
    masked[componentAt] === "<"
      ? componentAt + masked.slice(componentAt, callClose).replace(/[\s,]+$/, "").length - 1
      : closing(masked, componentAt)
  if (componentClose === -1 || callClose === -1)
    return leave("the default export is not written in place; write `useHead(() => …)` by hand")
  const edits: Edit[] = []
  const literal = masked[bodyAt] === "{" ? bodyAt : bodyAt + 1 + masked.slice(bodyAt + 1).search(/\S/)
  let returned = literal
  if (!object && masked[bodyAt] === "{") {
    const block = masked.slice(bodyAt, bodyClose + 1)
    returned = -1
    if (/(?<![\w$.])(?:links|scripts|styles)(?![\w$])/.test(block)) {
      const returns = [...block.matchAll(/(?<![\w$.])return(?![\w$])\s*\(?\s*/g)]
      if (returns.length === 1) returned = bodyAt + returns[0]!.index + returns[0]![0].length
      if (masked[returned] !== "{")
        return leave("`head` does not return one object written in place; write `useHead(() => …)` by hand")
    }
  }
  if (masked[returned] === "{") {
    const keys = headKeys(masked, returned, closing(masked, returned))
    if (typeof keys === "string") return leave(keys)
    edits.push(...keys)
  }
  const reads = findCalls(masked.slice(bodyAt, bodyClose + 1), ["resolveValue"])
  if (reads.length) {
    const loaders = binding(file, ROUTER, "routeLoader$")
    if (!loaders || findCalls(masked, [regExp(loaders.local)]).length !== 1)
      return leave("`resolveValue` reads a loader, and the file has not exactly one `routeLoader$`; write it by hand")
    const own = new RegExp(
      `(?<![\\w$.])export\\s+const\\s+([A-Za-z_$][\\w$]*)\\s*(?::[^=]+)?=\\s*${regExp(loaders.local)}(?![\\w$])`,
    ).exec(masked)?.[1]
    for (const read of reads) {
      const argument = masked.slice(bodyAt + read.open + 1, bodyAt + read.close).trim()
      if (!/^[A-Za-z_$][\w$]*$/.test(argument))
        return leave("`resolveValue` is called with more than a loader; write `useHead(() => …)` by hand")
      if (argument !== own)
        return leave(
          `\`resolveValue\` reads \`${argument}\`, not the loader of this file; write \`useHead(() => …)\` by hand`,
        )
      edits.push({ start: bodyAt + read.start, end: bodyAt + read.close + 1, text: "headData.value" })
    }
  }
  const body = applyEdits(
    source.slice(bodyAt, bodyClose + 1),
    edits.map((edit) => ({ ...edit, start: edit.start - bodyAt, end: edit.end - bodyAt })),
  )
  const call = `${reads.length ? "\n  const headData = useData();" : ""}\n  useHead(${object ? body : `() => ${body}`});`
  const inserts: Edit[] =
    masked[componentAt] === "{"
      ? [{ start: componentAt + 1, end: componentAt + 1, text: call }]
      : [
          { start: componentAt, end: componentAt, text: `{${call}\n  return ` },
          { start: componentClose + 1, end: componentClose + 1, text: ";\n}" },
        ]
  const unused: Array<{ at: number; name?: string }> = []
  const annotation = /^\s*:\s*([A-Za-z_$][\w$]*)/.exec(masked.slice(found.index + found[0].indexOf("head") + 4))?.[1]
  if (annotation) {
    const rest = withoutImports(
      masked.slice(0, found.index) + lines(masked.slice(found.index, end)) + masked.slice(end),
      parseImports(source, masked),
    )
    for (const statement of parseImports(source, masked))
      if (namesOf(source, statement).includes(annotation) && !used(rest, annotation))
        unused.push({ at: statement.start, name: annotation })
  }
  return {
    edits: [{ ...statementLines(source, found.index, end), text: "" }, ...inserts],
    left: [],
    imports: [{ from: QWIK, name: "useHead" }, ...(reads.length ? [{ from: QWIK, name: "useData" }] : [])],
    unused,
    ...(reads.length
      ? {
          after: {
            transform: "routeLoader",
            reason:
              "`resolveValue` reads a `routeLoader$` that is left; write `useHead(() => …)` with the data of its handler by hand",
          },
        }
      : {}),
  }
}

/** The object `export const head` becomes `export const meta = { head: { … } }`, `links`, `scripts` and `styles` renamed. */
function head(file: SourceFile): FixResult {
  const { source, masked, path } = file
  const found = /(?<![\w$.])export\s+const\s+head\s*(?::[^=]+)?=\s*/.exec(masked)
  const leave = leaving(found?.index ?? 0)
  if (!found) return leave("`head` is not a `const` written in place; write `meta.head` by hand")
  const open = found.index + found[0].length
  if (NOT_FOUND_FILE.test(path)) return headFunction(file, found, open)
  if (!PAGE_FILE.test(path)) return leave("a layout has no `meta`; write `useHead` in the layout by hand")
  if (masked[open] !== "{") return headFunction(file, found, open)
  if (exportsOf(masked).some((entry) => entry.name === "meta"))
    return leave("the file already exports `meta`; add `head` to it by hand")
  const close = closing(masked, open)
  if (close === -1) return leave("`head` is not an object written in place; write `meta.head` by hand")
  const keys = headKeys(masked, open, close)
  if (typeof keys === "string") return leave(keys)
  const edits: Edit[] = [
    { start: found.index, end: open, text: "export const meta = { head: " },
    { start: close + 1, end: close + 1, text: " }" },
    ...keys,
  ]
  const unused: Array<{ at: number; name?: string }> = []
  const annotation = /^\s*:\s*([A-Za-z_$][\w$]*)/.exec(masked.slice(found.index + found[0].indexOf("head") + 4))?.[1]
  if (annotation) {
    const rest = withoutImports(
      masked.slice(0, found.index) + lines(masked.slice(found.index, open)) + masked.slice(open),
      parseImports(source, masked),
    )
    for (const statement of parseImports(source, masked))
      if (namesOf(source, statement).includes(annotation) && !used(rest, annotation))
        unused.push({ at: statement.start, name: annotation })
  }
  return { edits, left: [], unused }
}

const BOOLEAN = /^(?:true|false)$/

/** The members of the object literal at `open`, each with its key and the offset and text of its value. */
function entriesAt(masked: string, source: string, open: number) {
  const close = closing(masked, open)
  return members(masked, open, close).flatMap((member) => {
    const key = /^\s*([A-Za-z_$][\w$]*)\s*:\s*/.exec(masked.slice(member.start, member.end))
    if (!key) return []
    const at = member.start + key[0].length
    return [{ key: key[1]!, at, text: source.slice(at, member.end).trim() }]
  })
}

/** The statements of masked code outside every bracket, each from its first character to its `;`, or to the end of a line that does not go on. */
function statementsOf(masked: string): Array<{ start: number; end: number }> {
  const found: Array<{ start: number; end: number }> = []
  let depth = 0
  let start = -1
  for (let i = 0; i < masked.length; i++) {
    const c = masked[i]!
    if (start === -1) {
      if (/\s/.test(c)) continue
      start = i
    }
    if (c === "(" || c === "[" || c === "{") depth++
    else if (c === ")" || c === "]" || c === "}") depth--
    else if (depth === 0 && c === ";") {
      found.push({ start, end: i + 1 })
      start = -1
    } else if (depth === 0 && c === "\n") {
      if (CONTINUES_AFTER.test(masked.slice(start, i).trimEnd()) || CONTINUES_BEFORE.test(masked.slice(i).trimStart()))
        continue
      found.push({ start, end: i })
      start = -1
    }
  }
  if (start !== -1) found.push({ start, end: masked.trimEnd().length })
  return found
}

const columnOf = (source: string, at: number): number => at - (source.lastIndexOf("\n", at - 1) + 1)

/** `text`, which starts at column `from`, with its other lines moved to start `to` columns in. */
function reindent(text: string, from: number, to: number): string {
  const strip = new RegExp(`^ {0,${from}}`)
  return text
    .split("\n")
    .map((line, index) =>
      index === 0 || !line.trim() ? line.trimEnd() : `${" ".repeat(to)}${line.replace(strip, "")}`,
    )
    .join("\n")
}

/** Each element of the array literal at `open`, written to start `indent` columns in; `[plugin, a, b]` becomes `() => plugin(a, b)`, since `markdown` takes `[plugin, options]`. */
function elementsAt(file: SourceFile, open: number, indent: number): string[] {
  const { source, masked } = file
  const text = (from: number, to: number) => {
    const start = from + masked.slice(from, to).search(/\S/)
    return { start, end: from + masked.slice(from, to).trimEnd().length }
  }
  return members(masked, open, closing(masked, open)).map((member) => {
    const { start, end } = text(member.start, member.end)
    if (masked[start] === "[" && closing(masked, start) === end - 1) {
      const items = members(masked, start, end - 1).map((item) => text(item.start, item.end))
      if (items.length > 2) {
        const [plugin, ...args] = items.map((item) =>
          reindent(source.slice(item.start, item.end), columnOf(source, item.start), indent),
        )
        return `() => ${plugin}(${args.join(", ")})`
      }
    }
    return reindent(source.slice(start, end), columnOf(source, start), indent)
  })
}

const list = (elements: string[], indent: number): string =>
  elements.every((element) => !element.includes("\n")) && elements.join(", ").length < 60
    ? `[${elements.join(", ")}]`
    : `[\n${elements.map((element) => `${" ".repeat(indent)}${element},`).join("\n")}\n${" ".repeat(indent - 2)}]`

const ENTRY_SSR = /^src\/entry\.ssr\.[jt]sx?$/

/** The attributes of `<html>` that `src/entry.ssr.*` gives in `containerAttributes`: those written as strings, and the names of the others. */
function containerAttributes(texts: ReadonlyMap<string, string>): { written: Record<string, string>; left: string[] } {
  const found = { written: {} as Record<string, string>, left: [] as string[] }
  for (const [path, source] of texts) {
    if (!ENTRY_SSR.test(path)) continue
    const { masked } = sourceFile(path, source)
    const key = /(?<![\w$.])containerAttributes\s*:\s*\{/.exec(masked)
    if (!key) continue
    const open = key.index + key[0].length - 1
    for (const member of members(masked, open, closing(masked, open))) {
      const text = source.slice(member.start, member.end).trim()
      const entry = /^(?:([\w$]+)|"([\w-]+)"|'([\w-]+)')\s*:\s*(?:"([^"\\]*)"|'([^'\\]*)')$/.exec(text)
      if (entry) found.written[(entry[1] ?? entry[2] ?? entry[3])!] = (entry[4] ?? entry[5])!
      else if (!text.startsWith("...")) found.left.push(/^["']?([\w$-]+)/.exec(text)?.[1] ?? text)
    }
  }
  return found
}

/** `/server` of `.gitignore`, the build output of Qwik Router, which is the source of a Hamur server. */
const IGNORED_SERVER = /^\/?server\/?[ \t]*(?:\r?\n|$)/m

function gitignore({ source }: SourceFile): FixResult {
  const found = IGNORED_SERVER.exec(source)
  return { edits: found ? [{ start: found.index, end: found.index + found[0].length, text: "" }] : [], left: [] }
}

/** `qwikRouter({ … })` of `vite.config.*` becomes a new `hamur.config.ts`: `app.trailingSlash: "always"` for its trailing slash, `@hamur/tailwind` in `use` for `@tailwindcss/vite`, and its `mdx` and `mdxPlugins` as `markdown`, with the imports and top-level statements its plugins use. */
function hamurConfig(file: SourceFile, texts: ReadonlyMap<string, string>): FixResult {
  const { source, masked } = file
  const statements = parseImports(source, masked)
  const found = binding(file, "@qwik.dev/router/vite", "qwikRouter")
  const tailwind = statements.find((statement) => statement.specifier === "@tailwindcss/vite")
  const leave = (reason: string): FixResult => ({
    edits: [],
    left: [found?.statement.start, tailwind?.start]
      .filter((at): at is number => at !== undefined)
      .map((at) => ({ at, reason })),
  })
  if (!found) return leave("the file does not call `qwikRouter`; add `@hamur/tailwind` to `use` by hand")
  const call = findCalls(masked, [regExp(found.local)])[0]
  if (!call) return { edits: [], left: [] }
  const options = call.open + 1 + masked.slice(call.open + 1, call.close).search(/\S|$/)
  const given = options < call.close
  if (given && masked[options] !== "{")
    return leave("the options of `qwikRouter` are not an object written in place; write `hamur.config.ts` by hand")
  const hidden =
    given &&
    members(masked, options, closing(masked, options)).some(({ start, end }) =>
      /^\s*(?:\.\.\.|\[|["']|(?:trailingSlash|mdx|mdxPlugins)\s*$)/.test(masked.slice(start, end)),
    )
  if (hidden)
    return leave(
      "the options of `qwikRouter` have a spread, a shorthand or a computed key; write `hamur.config.ts` by hand",
    )
  const entries = given ? entriesAt(masked, source, options) : []
  const trailing = entries.find((entry) => entry.key === "trailingSlash")
  if (trailing && !BOOLEAN.test(trailing.text))
    return leave("`trailingSlash` is not `true` or `false`; write `app.trailingSlash` by hand")
  const flags: Record<string, boolean> = {}
  const plugins = entries.find((entry) => entry.key === "mdxPlugins")
  if (plugins) {
    if (!plugins.text.startsWith("{"))
      return leave("`mdxPlugins` is not an object written in place; write `markdown` by hand")
    for (const flag of entriesAt(masked, source, plugins.at)) {
      if (!BOOLEAN.test(flag.text))
        return leave(`\`${flag.key}\` is not \`true\` or \`false\`; write \`markdown\` by hand`)
      flags[flag.key] = flag.text === "true"
    }
  }
  if (flags.rehypeSyntaxHighlight)
    return leave(
      "`rehypeSyntaxHighlight` has no counterpart; add `@shikijs/rehype` to `markdown.rehypePlugins` by hand",
    )
  const lists: Record<string, number> = {}
  const mdx = entries.find((entry) => entry.key === "mdx")
  if (mdx) {
    if (!mdx.text.startsWith("{")) return leave("`mdx` is not an object written in place; write `markdown` by hand")
    for (const entry of entriesAt(masked, source, mdx.at)) {
      if (entry.key === "remarkPlugins" || entry.key === "rehypePlugins") {
        if (!entry.text.startsWith("["))
          return leave(`\`${entry.key}\` is not an array written in place; write \`markdown.${entry.key}\` by hand`)
        lists[entry.key] = entry.at
      } else if (entry.key !== "providerImportSource")
        return leave(`\`mdx.${entry.key}\` has no counterpart; write \`markdown\` by hand`)
    }
  }
  const pluginText = Object.values(lists)
    .map((open) => masked.slice(open, closing(masked, open) + 1))
    .join("\n")
  let reads = pluginText
  const outside = withoutImports(masked, statements)
  const all = statementsOf(outside)
  const tops = all.filter((each) => !/^export\s+default\b/.test(outside.slice(each.start)))
  const exporting = all.find((each) => /^export\s+default\b/.test(outside.slice(each.start)))
  const declaredIn = (text: string) =>
    new Set([...text.matchAll(/(?<![\w$.])(?:const|let|var|function)\s+([A-Za-z_$][\w$]*)/g)].map((each) => each[1]!))
  const ownPlugin = declaredIn(pluginText)
  const inner = [...declaredIn(exporting ? outside.slice(exporting.start, exporting.end) : "")].find(
    (name) => !ownPlugin.has(name) && used(pluginText, name),
  )
  if (inner !== undefined)
    return leave(`a plugin uses \`${inner}\`, declared in the default export; write \`markdown\` by hand`)
  const copied = new Set<{ start: number; end: number }>()
  for (let more = true; more;) {
    more = false
    for (const statement of tops) {
      if (copied.has(statement)) continue
      const text = outside.slice(statement.start, statement.end)
      const names = [...topLevel(text)]
      const declared = [...copied].flatMap((other) => [...topLevel(outside.slice(other.start, other.end))])
      if (names.some((name) => used(reads, name)) || (!names.length && declared.some((name) => used(text, name)))) {
        copied.add(statement)
        reads += `\n${text}`
        more = true
      }
    }
  }
  const imported: string[] = []
  const names = new Set<string>()
  for (const statement of statements) {
    const local = namesOf(source, statement)
    if (!local.some((name) => used(reads, name))) continue
    if (statement.specifier.startsWith("."))
      return leave(`a plugin is imported from \`${statement.specifier}\`; write \`markdown\` by hand`)
    for (const name of local) names.add(name)
    imported.push(source.slice(statement.start, statement.end))
  }
  const first = statements[0] && source.slice(statements[0].start, statements[0].end)
  const quote = first?.includes("'") ? "'" : '"'
  const semicolon = !first || first.trimEnd().endsWith(";") ? ";" : ""
  const string = (text: string) => `${quote}${text}${quote}`
  const importLine = (clause: string, from: string) => `import ${clause} from ${string(from)}${semicolon}`
  const remark = [...(flags.remarkGfm ? ["remarkGfm"] : [])]
  if (lists.remarkPlugins !== undefined) remark.push(...elementsAt(file, lists.remarkPlugins, 6))
  const rehype = lists.rehypePlugins === undefined ? [] : elementsAt(file, lists.rehypePlugins, 6)
  const markdown = [
    ...(remark.length ? [`    remarkPlugins: ${list(remark, 6)},`] : []),
    ...(rehype.length ? [`    rehypePlugins: ${list(rehype, 6)},`] : []),
    ...(flags.rehypeAutolinkHeadings ? [`    headingLinks: ${string("prepend")},`] : []),
  ]
  const html = containerAttributes(texts)
  const attributes = Object.entries(html.written).map(
    ([key, value]) => `${/^[A-Za-z_$][\w$]*$/.test(key) ? key : string(key)}: ${string(value)}`,
  )
  const slash = trailing?.text !== "false"
  const app = [
    ...(attributes.length ? [`    head: { htmlAttrs: { ${attributes.join(", ")} } },`] : []),
    ...(slash ? [`    trailingSlash: ${string("always")},`] : []),
  ]
  const notes = [
    ...(slash ? ["`/about` goes to `/about/` with 308, where Qwik Router answers 301"] : []),
    ...(html.left.length
      ? [`write ${html.left.map(code).join(", ")} of \`containerAttributes\` in \`app.head.htmlAttrs\` by hand`]
      : []),
  ]
  const body = [
    `  framework: ${string("qwik")},`,
    ...(tailwind ? ["  use: [tailwind()],"] : []),
    ...(app.length ? [`  app: {\n${app.join("\n")}\n  },`] : []),
    ...(markdown.length ? [`  markdown: {\n${markdown.join("\n")}\n  },`] : []),
  ]
  const lines = [
    importLine("{ defineConfig }", "hamur"),
    ...(tailwind ? [importLine("tailwind", "@hamur/tailwind")] : []),
    ...(flags.remarkGfm && !names.has("remarkGfm") ? [importLine("remarkGfm", "remark-gfm")] : []),
    ...imported,
  ]
  const prelude = [...copied]
    .sort((a, b) => a.start - b.start)
    .map((statement) => source.slice(statement.start, statement.end))
  const text = `${lines.join("\n")}\n\n${prelude.length ? `${prelude.join("\n")}\n\n` : ""}export default defineConfig(() => ({\n${body.join("\n")}\n}))${semicolon}\n`
  return {
    edits: [],
    left: [],
    files: [{ path: "hamur.config.ts", text }],
    ...(notes.length ? { note: notes.join("; ") } : {}),
  }
}

/** The reader of the menus that moved to `app/content/menus/`: Qwik Router's `useContent().menu` as `menuOf(path)`. */
function menuReader(): FixResult {
  return { edits: [], left: [], files: [{ path: "app/utils/menu.ts", text: MENU_READER }] }
}

/** Compiler options `.hamur/tsconfig.json` sets, and those of a build that Hamur does not run. */
const HAMUR_OPTIONS = new Set([
  "target",
  "module",
  "moduleResolution",
  "jsx",
  "jsxImportSource",
  "strict",
  "types",
  "paths",
  "baseUrl",
  "rootDirs",
  "customConditions",
  "noEmit",
  "outDir",
  "incremental",
  "tsBuildInfoFile",
  "skipLibCheck",
  "allowImportingTsExtensions",
  "isolatedModules",
  "verbatimModuleSyntax",
])
const HAMUR_INCLUDE = ["app", "server", ".hamur/types", "hamur.config.ts"]

/** A path of the app as it is after the move: `src/routes/` is `app/pages/`, the rest of `src/` is `app/`. */
function movedPath(path: string): string {
  const plain = path.replace(/^\.\//, "")
  if (plain === "src/routes" || plain.startsWith("src/routes/")) return `app/pages${plain.slice("src/routes".length)}`
  if (plain === "src" || plain.startsWith("src/")) return `app${plain.slice("src".length)}`
  return plain
}

/** `tsconfig.json` extends `.hamur/tsconfig.json`: the options Hamur sets go, `include` names `app`, `server` and `.hamur/types`, and the app's other paths follow the move. */
function tsconfig(file: SourceFile): FixResult {
  const leave = leaving(0)
  let parsed: unknown
  try {
    parsed = Bun.JSONC.parse(file.source)
  } catch {
    return leave("`tsconfig.json` does not parse; extend `./.hamur/tsconfig.json` by hand")
  }
  if (!isPlainObject(parsed)) return leave("`tsconfig.json` is not an object; extend `./.hamur/tsconfig.json` by hand")
  if (parsed.extends !== undefined)
    return leave("`tsconfig.json` extends another file; extend `./.hamur/tsconfig.json` by hand")
  const paths = (value: unknown): string[] | undefined =>
    Array.isArray(value) && value.every((each) => typeof each === "string") ? value : undefined
  const options = isPlainObject(parsed.compilerOptions) ? parsed.compilerOptions : {}
  const kept = Object.fromEntries(Object.entries(options).filter(([key]) => !HAMUR_OPTIONS.has(key)))
  const include = [...HAMUR_INCLUDE]
  for (const path of paths(parsed.include) ?? []) {
    const moved = movedPath(path)
    if (/(?:^|\/)[^/]*\.config\.[^/]*$/.test(moved) || moved === "app" || moved.startsWith("app/")) continue
    if (!include.includes(moved)) include.push(moved)
  }
  const exclude = paths(parsed.exclude)?.map(movedPath)
  const out: Record<string, unknown> = { extends: "./.hamur/tsconfig.json" }
  if (Object.keys(kept).length) out.compilerOptions = kept
  out.include = include
  if (exclude?.length) out.exclude = exclude
  for (const [key, value] of Object.entries(parsed))
    if (!["extends", "compilerOptions", "include", "exclude"].includes(key))
      out[key] = key === "files" ? (paths(value)?.map(movedPath) ?? value) : value
  const indent = /^[ \t]+/m.exec(file.source)?.[0] ?? "  "
  return {
    edits: [{ start: 0, end: file.source.length, text: `${JSON.stringify(out, null, indent)}\n` }],
    left: [],
  }
}

/** The `type LinkProps` an import of `@qwik.dev/router` holds, and the edit that moves it to the adapter. */
function linkPropsImport(
  file: SourceFile,
): { statement: ImportStatement; local: string; typeOnly: boolean } | undefined {
  const { source, masked } = file
  for (const statement of parseImports(source, masked)) {
    if (statement.specifier !== ROUTER) continue
    if (statement.typeOnly && statement.clause) {
      const named = /\{([^{}]*)\}/.exec(source.slice(statement.clause.start, statement.clause.end))?.[1] ?? ""
      for (const part of named.split(",")) {
        const found = /^\s*LinkProps(?:\s+as\s+([A-Za-z_$][\w$]*))?\s*$/.exec(part)
        if (found) return { statement, local: found[1] ?? "LinkProps", typeOnly: true }
      }
    }
    const found = statement.bindings.find((each) => each.kind === "named" && each.imported === "LinkProps")
    if (found) return { statement, local: found.local, typeOnly: false }
  }
  return undefined
}

/** `LinkProps` of `@qwik.dev/router` is the adapter's; a `component$<LinkProps>((props) => …)` that spreads `props` into `Link` takes `href` and passes it as `to`, so its callers keep `href`. */
function linkProps(file: SourceFile): FixResult {
  const { source, masked } = file
  const found = linkPropsImport(file)
  if (!found) return { edits: [], left: [] }
  const { statement, local } = found
  const imports = [{ from: QWIK, name: local === "LinkProps" ? "type LinkProps" : `type LinkProps as ${local}` }]
  const unused = [found.typeOnly ? { at: statement.start } : { at: statement.start, name: local }]
  const link = binding(file, ROUTER, "Link")?.local
  const edits: Edit[] = []
  if (link !== undefined) {
    const quote = source.slice(statement.start, statement.end).includes("'") ? "'" : '"'
    const spread = new RegExp(`<${regExp(link)}\\s+\\{\\s*\\.\\.\\.\\s*([A-Za-z_$][\\w$]*)\\s*\\}`, "g")
    for (const tag of source.matchAll(spread)) {
      if (!visible(file, tag.index)) continue
      const props = tag[1]!
      const attributes = attributesAt(source, tag.index + 1 + link.length)
      if (attributes?.some((attribute) => attribute.name === "href" || attribute.name === "to")) continue
      const wrapper = new RegExp(
        `component\\$\\s*(?:<\\s*(${regExp(local)})\\s*>)?\\s*\\(\\s*\\(\\s*(${regExp(props)})\\s*(?::\\s*(${regExp(local)})\\s*)?\\)\\s*=>`,
        "dg",
      )
      const component = [...masked.slice(0, tag.index).matchAll(wrapper)].at(-1)
      const call = component && masked.indexOf("(", component.index + "component$".length)
      const close = call === undefined ? -1 : closing(masked, call)
      const type = component?.indices?.[1] ?? component?.indices?.[3]
      const param = component?.indices?.[2]
      if (!type || !param || close < tag.index) continue
      edits.push(
        {
          start: type[0],
          end: type[1],
          text: `Omit<${local}, ${quote}to${quote} | ${quote}href${quote}> & { href: string }`,
        },
        { start: param[0], end: param[1], text: `{ href, ...${props} }` },
        { start: tag.index + tag[0].length, end: tag.index + tag[0].length, text: " to={href}" },
      )
      const reads = new RegExp(`(?<![\\w$.])${regExp(props)}\\.href(?![\\w$])`, "g")
      for (const read of masked.slice(param[1], close).matchAll(reads))
        edits.push({ start: param[1] + read.index, end: param[1] + read.index + read[0].length, text: "href" })
    }
  }
  return { edits, left: [], imports, unused }
}

/** A frontmatter `meta:` list of meta tags, which Hamur reads as the page's `meta`, becomes `meta.head.meta`, with `title` and `description` moved into `meta.head` beside it. */
function frontmatterMeta(file: SourceFile): FixResult {
  const none: FixResult = { edits: [], left: [] }
  if (!/\.mdx?$/.test(file.path)) return none
  const front = /^---\r?\n([\s\S]*?)\r?\n---/.exec(file.source)
  if (!front) return none
  const start = front[0].indexOf("\n") + 1
  const rows = front[1]!.split("\n")
  const at = rows.findIndex((row) => /^meta:\s*$/.test(row))
  if (at === -1) return none
  let stop = at + 1
  while (stop < rows.length && (/^[ \t-]/.test(rows[stop]!) || !rows[stop]!.trim())) stop++
  const items = rows.slice(at + 1, stop)
  const first = items.find((row) => row.trim())
  if (!first || !/^\s*-/.test(first)) return none
  const base = /^\s*/.exec(first)![0].length
  const single = (key: string) => {
    const index = rows.findIndex((row) => new RegExp(`^${key}:[ \\t]*(?![|>][-+0-9]*\\s*$)\\S`).test(row))
    if (index === -1 || /^[ \t]/.test(rows[index + 1] ?? "")) return undefined
    return { index, value: rows[index]!.slice(key.length + 1).trim() }
  }
  const title = single("title")
  const description = single("description")
  const head = [
    "meta:",
    "  head:",
    ...(title ? [`    title: ${title.value}`] : []),
    "    meta:",
    ...(description ? ["      - name: description", `        content: ${description.value}`] : []),
    ...items
      .filter((row) => row.trim())
      .map((row) => `      ${row.slice(Math.min(base, /^\s*/.exec(row)![0].length))}`),
  ]
  const kept = rows.flatMap((row, index) =>
    index === at
      ? head
      : (index > at && index < stop) || index === title?.index || index === description?.index
        ? []
        : [row],
  )
  return {
    edits: [{ start, end: start + front[1]!.length, text: kept.join("\n") }],
    left: [],
  }
}

/** Each exported `onGet`, `onPost`, … of an `index.ts` of `src/routes/` becomes a raw handler of `server/routes/`; `json(status, data)` is the response. */
function endpoint(file: SourceFile): FixResult {
  const found = ENDPOINT_FILE.exec(file.path)
  const leave = leaving(0)
  if (!found)
    return leave("not the endpoint of a folder of `src/routes/`; write `defineHandler({ route, raw: true })` by hand")
  const folder = found[1] ?? ""
  const read = routeOf(folder)
  if (typeof read === "string") return leave(read)
  const { route, words } = read
  const names = exportsOf(file.masked).map((entry) => entry.name)
  if (names.includes("onRequest")) return leave('exports `onRequest`; write a handler with `method: "*"` by hand')
  const methods = ENDPOINT_METHODS.filter((method) => names.includes(`on${capital(method.toLowerCase())}`))
  if (!methods.length)
    return leave("exports none of `onGet`, `onPost`, `onPut`, `onPatch`, `onDelete`, `onHead` and `onOptions`")
  const serverPath = `server/routes/${folder || "index"}.ts`
  const copied = new Set<string>()
  const parts: string[] = []
  const door: string[] = []
  for (const method of methods) {
    const exportName = `on${capital(method.toLowerCase())}`
    const lifted = lift(file, exportName, ["params", "query", "url", "json"], serverPath, OWNED)
    if (typeof lifted === "string") return leave(`\`${exportName}\` ${lifted}`)
    for (const line of lifted.copied) copied.add(line.replace(/(from\s*["'])~\//, "$1#app/"))
    const name = `${method.toLowerCase()}${words.map(capital).join("") || "Index"}`
    door.push(name)
    parts.push(
      `${lifted.text}\n\nexport const ${name} = defineHandler({\n  route: ${JSON.stringify(`/${route.join("/")}`)},\n  method: "${method}",\n  raw: true,\n  handler: async (_, { event }) => {\n    let response: Response | undefined;\n    await ${exportName}({\n      params: event.params,\n      url: event.url,\n      query: event.url.searchParams,\n      json: (status, data) => {\n        response = Response.json(data, { status });\n      },\n    });\n    return response ?? new Response(null, { status: 204 });\n  },\n});\n`,
    )
  }
  const text = `${[`import { defineHandler } from "${SERVER}";`, ...copied].join("\n")}\n\n${parts.join("\n")}`
  return { edits: [], left: [], files: [{ path: serverPath, text, door }] }
}

/** The file that `mdx.providerImportSource` of `vite.config.*` names, as a path of the app. */
function providerFile(paths: ReadonlySet<string>, texts: ReadonlyMap<string, string>): string | undefined {
  for (const [path, text] of texts) {
    if (!VITE_CONFIG.test(path)) continue
    const specifier = PROVIDER.exec(text)?.[2]
    if (specifier === undefined) continue
    const base = specifier.startsWith("~/") ? posix.join("src", specifier.slice(2)) : posix.normalize(specifier)
    for (const candidate of [base, ...SCRIPT_EXTENSIONS.flatMap((ext) => [`${base}${ext}`, `${base}/index${ext}`])])
      if (paths.has(candidate)) return candidate
  }
  return undefined
}

const FENCE = /^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1[^\n]*$/gm
const hasMdx = (text: string): boolean => {
  const prose = text.replace(FENCE, "").replace(/`[^`\n]*`/g, "")
  return /^(?:import|export)\s/m.test(prose) || /<\/?[A-Za-z][^>]*>/.test(prose)
}

/** A `plugin*` file of `src/routes/` that exports no `onRequest`, `onGet`, … is a module of the app, which moves to `app/`; a `.tsx`, `.jsx`, `.mdx` or `.md` beside a route, which Qwik Router does not route, moves as `_<name>`, which Hamur's scan does not route either. */
const place: NonNullable<MigrationSource["place"]> = (path, to, paths, texts) => {
  if (path === ".gitignore") return IGNORED_SERVER.test(texts.get(path) ?? "") ? undefined : false
  if (to?.endsWith("/index.md") && MARKDOWN_INDEX.test(path) && hasMdx(texts.get(path) ?? ""))
    return { to: to.replace(/\.md$/, ".mdx") }
  if (to !== undefined && path === providerFile(paths, texts)) return { to: `app/mdx-components${extname(path)}` }
  const plugin = PLUGIN_FILE.exec(path)
  if (plugin && path !== V1_ERRORS) {
    const names = exportsOf(sourceFile(path, texts.get(path) ?? "").masked).map((entry) => entry.name)
    if (names.some((name) => REQUEST_EXPORTS.includes(name))) return undefined
    return {
      to: `app/${plugin[1] === undefined ? "" : `${plugin[1]}/`}${plugin[2]}`,
      status: "same",
      note: "it exports no `onRequest`, `onGet` or other request handler, so it is a module of the app",
    }
  }
  const beside = BESIDE_ROUTE.exec(path)
  if (beside && to === `app/pages/${path.slice("src/routes/".length)}` && !/^(?:_|index$)/.test(beside[2]!)) {
    const [, folder, name, ext] = beside
    const moved = `app/pages/${folder === undefined ? "" : `${folder}/`}_${name}.${ext}`
    const near = suggest(name!, FOLDER_FILES)
    if (near !== undefined)
      return {
        to: moved,
        left: `\`_${name}.${ext}\` would read as the \`_${near}\` file of the folder; move it out of \`app/pages/\` by hand`,
      }
    return {
      to: moved,
      note: "Qwik Router routes only `index` and `layout` files; a `_` file is not a route in Hamur either",
    }
  }
  return undefined
}

const ROOT_TEXT =
  "the root component of Qwik Router; `app/app.tsx` keeps its body around `<Outlet />`, its `<Head />` is `useHead`, `<body class>` is `bodyAttrs`, a `window:on…$` of `<body>` is `useOnWindow`, and a `body` flex column reaches the core's root element through `app.rootAttrs`"

const removed = (name: string): MigrationRow[] =>
  imports(ROUTER, [{ name, status: "same", hamur: "–", note: "removed: Hamur renders the document" }])

/** What a Qwik Router 2 app uses, and its Hamur equivalent. `apps/web/content/15.10-migrating-from-qwik-city.md` agrees row by row (`qwik-city.test.ts`). */
export const qwikCity: MigrationSource = {
  id: "qwik-city",
  name: "Qwik City",
  config: [],
  packages: [ROUTER],
  dirs: [
    "src",
    "public/_redirects",
    "public/_headers",
    "public",
    "adapters",
    "vite.config.ts",
    "vite.config.mts",
    "vite.config.js",
    "vite.config.mjs",
    "tsconfig.json",
    ".gitignore",
  ],
  skip: ["node_modules", "/dist", "/server", "/tmp"],
  extensions: [".md", ".mdx", ".css"],
  assets: { extensions: ["*"], to: (path) => (path.startsWith("src/") ? movedPath(path) : undefined) },
  alias: { prefix: "#app/", dir: "src", to: "app" },
  older: {
    packages: ["@builder.io/qwik-city"],
    message: (dir) => diagnostic("HAMUR_E0260", { dir, command: MIGRATE_V2 }),
  },
  missing: (dir) =>
    diagnostic("HAMUR_E0201", { dir, missing: '"@qwik.dev/router"', article: "a", name: "Qwik Router" }),
  specifiers: SPECIFIERS,
  place,
  rows: [
    ...routes("index.{tsx,jsx}", ...moveTo({ root: "app/pages/index.{ext}", below: "app/pages/{path}/index.{ext}" })),
    ...routes("index.mdx", ...moveTo({ root: "app/pages/index.mdx", below: "app/pages/{path}/index.mdx" })),
    ...routes("index.md", ...moveTo({ root: "app/pages/index.md", below: "app/pages/{path}/index.md" })),
    ...routes(
      "404.{tsx,jsx}",
      ...moveTo({ root: "app/pages/_not-found.{ext}", below: "app/pages/{path}/_not-found.{ext}" }),
    ),
    ...routes(
      "layout-*.{tsx,jsx}",
      { root: "app/layouts/<name>.tsx", below: "app/layouts/<name>.tsx" },
      {
        note: "a named layout is `app/layouts/<name>.tsx` and `meta.layout` of the pages that use it; move it by hand",
      },
    ),
    ...routes(
      "index@*.{tsx,jsx}",
      { root: "app/layouts/<name>.tsx", below: "app/layouts/<name>.tsx" },
      { note: "a page that names its layout with `@` is `meta.layout` of the page; move it by hand" },
    ),
    ...routes("layout.{tsx,jsx}", ...moveTo({ root: "app/layouts/default.{ext}", below: "app/pages/{path}.{ext}" })),
    ...(["root", "below"] as const).map((place): MigrationRow => ({
      match: { kind: "file", glob: place === "root" ? "src/routes/menu.md" : "src/routes/**/menu.md" },
      hamur: code(place === "root" ? "app/content/menus/index.md" : "app/content/menus/{path}.md"),
      status: "same",
      note: "`app/utils/menu.ts` is written beside it: `menuOf(path)` gives the `ContentMenu` of the deepest folder of `path` that has a menu",
      rewrite: {
        kind: "move",
        to: place === "root" ? "app/content/menus/index.md" : "app/content/menus/{path}.md",
        transform: "menuReader",
      },
    })),
    {
      match: { kind: "file", glob: V1_ERRORS },
      hamur: code(`delete ${V1_ERRORS}`),
      status: "same",
      note: "removed: Qwik's `migrate-v2` writes it for the error page of Qwik Router",
      rewrite: { kind: "delete" },
    },
    ...routes(
      "plugin*.{ts,tsx,js}",
      { root: "defineRouteMiddleware", below: "defineRouteMiddleware" },
      {
        note: "`onRequest`, `onGet` and `onPost` of a plugin are a route middleware, `defineHandler({ route, raw: true })` for an endpoint, or `routeRules` with `redirect: { to, status }` for a redirect",
      },
    ),
    ...routes(
      "index.{ts,js}",
      { root: "defineHandler({ route, raw: true })", below: "defineHandler({ route, raw: true })" },
      { transform: "endpoint" },
    ),
    {
      match: { kind: "file", glob: "src/routes/**" },
      hamur: code("app/pages/{path}"),
      status: "same",
      rewrite: { kind: "move", to: "app/pages/{path}" },
    },
    ...["tsx", "jsx"].map((ext): MigrationRow => ({
      match: { kind: "file", glob: `src/root.${ext}` },
      hamur: code(`app/app.${ext}`),
      status: "manual",
      note: `${ROOT_TEXT}; then delete src/root.${ext}`,
    })),
    {
      match: { kind: "file", glob: "src/entry.*" },
      hamur: code("delete src/{unnumbered}"),
      status: "same",
      note: "removed: the core renders; `containerAttributes` of `renderToStream` is `app.head.htmlAttrs` in the new `hamur.config.ts`",
      rewrite: { kind: "delete" },
    },
    {
      match: { kind: "file", glob: "src/**" },
      hamur: code("app/{path}"),
      status: "same",
      rewrite: { kind: "move", to: "app/{path}" },
    },
    {
      match: { kind: "file", glob: "tsconfig.json" },
      hamur: code('"extends": "./.hamur/tsconfig.json"'),
      status: "same",
      rewrite: { kind: "transform", name: "tsconfig" },
    },
    {
      match: { kind: "file", glob: "public/_redirects" },
      hamur: code("routeRules"),
      status: "manual",
      note: "only Cloudflare reads `_redirects`; each line is a `routeRules` entry with `redirect: { to, status }` in `hamur.config.ts`",
    },
    {
      match: { kind: "file", glob: "public/_headers" },
      hamur: code("routeRules"),
      status: "manual",
      note: "only Cloudflare reads `_headers`; each path is a `routeRules` entry with `headers` in `hamur.config.ts`",
    },
    {
      match: { kind: "file", glob: "adapters/static/vite.config.*" },
      hamur: `${code('preset: "static"')}, ${code("site.url")}, ${code("prerender")}`,
      status: "manual",
      note: "`staticAdapter({ origin })` is the `static` preset, `site.url` and a `prerender` list",
    },
    {
      match: { kind: "file", glob: "adapters/*/vite.config.*" },
      hamur: code("preset"),
      status: "manual",
      note: "the host is the `preset` of `hamur.config.ts`, `bun` when there is none; delete the file and its script",
    },
    {
      match: { kind: "file", glob: ".gitignore" },
      hamur: code("server/"),
      status: "manual",
      note: "`/server` is the build output of Qwik Router and the source of a Hamur server; the line is removed, delete the old output",
      rewrite: { kind: "transform", name: "gitignore" },
    },
    {
      match: { kind: "import", from: "@qwik.dev/core", name: "Slot" },
      hamur: importedFrom("Outlet", QWIK),
      status: "same",
      rewrite: { kind: "transform", name: "layoutSlot" },
    },
    ...imports(ROUTER, [
      {
        name: "routeLoader$",
        hamur: `${code('defineHandler({ method: "GET" })')}, ${code("reads")}, ${code("useData")}`,
        status: "same",
        rewrite: { kind: "transform", name: "routeLoader" },
      },
      {
        name: "z",
        hamur: importedFrom("z", "zod"),
        status: "manual",
        note: '`bun add zod`; an empty field of a form is `undefined`, not `""`: give the string its message with `z.string({ error })`',
        rewrite: { kind: "import", from: "zod" },
      },
      ...["routeAction$", "globalAction$", "zod$", "valibot$", "validator$"].map((name) => ({
        name,
        hamur: `${code("defineHandler")}, ${code("Form")}`,
        status: "manual" as const,
        note: "a handler exported from `server/index.ts`, posted to with `Form action={fn}` or called with `useAction($(fn))`",
      })),
      {
        name: "server$",
        hamur: code("defineHandler"),
        status: "manual",
        note: "a handler exported through `server/index.ts` and called through `#server`",
      },
      {
        name: "useLocation",
        hamur: importedFrom("useRoute", QWIK),
        status: "manual",
        note: '`url.pathname` is `path`, `params` is the same, `isNavigating` is `useNavigation().state !== "idle"` and `prevUrl` is the last `path` kept in a signal by a `useTask$` that tracks `useRoute().path`',
      },
      {
        name: "useNavigate",
        hamur: importedFrom("useRouter", QWIK),
        status: "manual",
        note: "`useRouter().navigate`; `{ replaceState: true }` is `useRouter().replace(to)`, and a target that changes only the query is `useRouter().replace({ query: (search) => ({ ...search, code }) })`",
      },
      {
        name: "Link",
        hamur: importedFrom("Link", QWIK),
        status: "same",
        rewrite: { kind: "import", from: QWIK },
      },
      {
        name: "LinkProps",
        hamur: importedFrom("LinkProps", QWIK),
        status: "same",
        note: "`href` is `to`; a component that spreads its props into `Link` takes `href` and passes `to={href}`",
        rewrite: { kind: "transform", name: "linkProps" },
      },
      {
        name: "Form",
        hamur: importedFrom("Form", QWIK),
        status: "manual",
        note: "its `action` is a handler, not a `routeAction$`",
        rewrite: { kind: "import", from: QWIK },
      },
      {
        name: "useDocumentHead",
        hamur: "–",
        status: "same",
        note: "removed: the core writes the head",
      },
      {
        name: "RouterHead",
        hamur: "–",
        status: "same",
        note: "removed: the core writes the head",
      },
      {
        name: "useContent",
        hamur: `${code("useMarkdownPage()")} (${code(QWIK)})`,
        status: "manual",
        note: "`headings` is the same; `menu` is `menuOf(path)` of `app/utils/menu.ts`, which `--write` writes when the app has a `menu.md`",
      },
      {
        name: "ErrorBoundary",
        hamur: importedFrom("ErrorBoundary", QWIK),
        status: "manual",
        note: "check its props against the `ErrorBoundary` of the adapter",
      },
      {
        name: "usePreventNavigate$",
        hamur: importedFrom("usePreventNavigate", QWIK),
        status: "manual",
        note: "its callback is a QRL",
      },
    ]),
    ...["useQwikRouter", "QwikRouterProvider", "RouterOutlet", "ServiceWorkerRegister"].flatMap(removed),
    ...imports(ROUTER, [
      { name: "DocumentHead", status: "same", hamur: "–", note: "removed with the `head` it types" },
      { name: "RequestHandler", status: "same", hamur: "–", note: "removed with the handler it types" },
    ]),
    ...imports(ROUTER, [
      {
        name: "QwikRouterMockProvider",
        status: "none",
        note: "the router has no mock provider: test the page with `setup()` and `createPage()` of `hamur/test`",
      },
    ]),
    ...exported([
      {
        name: "head",
        hamur: code("meta.head"),
        status: "manual",
        note: "an object becomes `meta.head`; a function becomes `useHead(() => …)` in the component",
        transform: "head",
        files: /^src\/routes\//,
      },
      ...REQUEST_EXPORTS.map((name) => ({
        name,
        hamur: `${code("defineRouteMiddleware")}, ${code("defineHandler({ middleware })")}`,
        status: "manual" as const,
        note: "a guard of a page or of the pages below a layout is a route middleware, which does not run for the address of a handler their `reads` name: give that handler the guard in its `middleware` too; one that answers the request itself is a `defineHandler({ route, raw: true })`",
        files: /^src\/routes\/(?:.+\/)?(?:layout[^/]*\.[jt]sx?|index[^/]*\.[jt]sx)$/,
      })),
    ]),
    {
      match: { kind: "import", from: "~", below: true },
      hamur: code("#app/…"),
      status: "same",
      rewrite: { kind: "transform", name: "rename:tilde" },
    },
    {
      match: { kind: "dependency", name: ROUTER },
      hamur: `${code(QWIK)}, ${code("hamur")}`,
      status: "same",
      note: `${code(`bun remove ${ROUTER} vite`)}, then ${code(`bun add hamur ${QWIK}`)}; with an \`.mdx\` file ${code("bun add -d @mdx-js/mdx")}`,
    },
    {
      match: { kind: "dependency", name: "vite" },
      hamur: "–",
      status: "same",
      note: "removed: the adapter compiles",
    },
    ...(
      [
        { kind: "import", from: "@qwik.dev/router/adapters", below: true },
        { kind: "import", from: "@qwik.dev/router/vite", name: "extendConfig" },
      ] as const
    ).map((match): MigrationRow => ({
      match,
      hamur: code("preset"),
      status: "same",
      note: "removed with its file: the host is the `preset` of `hamur.config.ts`",
    })),
    {
      match: { kind: "import", from: "@qwik.dev/router/vite", name: "qwikRouter" },
      hamur: "–",
      status: "same",
      note: "removed: the adapter compiles; its options are written to a new `hamur.config.ts`",
      rewrite: { kind: "transform", name: "hamurConfig" },
    },
    {
      match: { kind: "import", from: "@qwik.dev/core/optimizer", name: "qwikVite" },
      hamur: "–",
      status: "same",
      note: "removed: the adapter compiles",
    },
    {
      match: { kind: "import", from: "vite-tsconfig-paths" },
      hamur: "–",
      status: "same",
      note: "removed: `imports` of package.json resolves",
    },
    {
      match: { kind: "import", from: "@tailwindcss/vite" },
      hamur: `${code("@hamur/tailwind")} in ${code("use")}`,
      status: "same",
      note: '`import tailwind from "@hamur/tailwind"` and `use: [tailwind()]` in the new `hamur.config.ts`; `use: ["@hamur/tailwind"]` fails with `HAMUR_E0220`',
      rewrite: { kind: "transform", name: "hamurConfig" },
    },
    {
      match: { kind: "query", name: "jsx" },
      hamur: code("?meta"),
      status: "manual",
      note: "Hamur has no image component import; `?meta` gives the image's `src`, `width` and `height` for an `<img>`",
    },
    {
      match: { kind: "global", name: "import.meta.env" },
      hamur: code("app/env.ts"),
      status: "manual",
      note: "`MODE`, `DEV`, `PROD`, `SSR` and `BASE_URL` are the same; any other name, such as a `PUBLIC_` variable, is an entry of `defineEnv` in `app/env.ts` with `public: true, static: true`",
    },
    {
      match: { kind: "import", from: "vite-plugin-node-polyfills", name: "nodePolyfills" },
      hamur: "–",
      status: "none",
      note: "a client import of a Node built-in is an error of the build; remove the plugin",
    },
    ...["mdx.remarkPlugins", "mdx.rehypePlugins", "mdxPlugins"].map((key): MigrationRow => ({
      match: { kind: "config", key },
      hamur: `${code("markdown.remarkPlugins")}, ${code("markdown.rehypePlugins")}`,
      status: "manual",
      note: "MDX runs the plugins of `markdown`; `remarkGfm` is `remark-gfm` listed there and `rehypeAutolinkHeadings` is `markdown.headingLinks`",
    })),
  ],
  transforms: { layoutSlot, routeLoader, head, endpoint, gitignore, hamurConfig, tsconfig, linkProps, menuReader },
  renames: { tilde, linkHref: qwikLinkHref, frontmatterMeta },
}
