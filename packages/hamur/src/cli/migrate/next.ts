import { posix } from "node:path"
import {
  applyEdits,
  closing,
  findCalls,
  jsxOf,
  mask,
  members,
  parseImports,
  type Edit,
  type ImportStatement,
} from "../../build/source-scan.ts"
import { exportsOf, importsOf, specifierQuotes } from "./engine.ts"
import { HANDLER_ADDRESS } from "./load-body.ts"
import { pageRead } from "./page-read.ts"
import { nextLinkHref } from "./renames.ts"
import type { FixResult, MigrationRow, MigrationSource, Rewrite, SourceFile, Status } from "./types.ts"

const REACT = "@hamur/adapter-react"
const APP = "hamur/app"
const SERVER = "hamur/server"
const SPECIFIERS = /^(?:next|@next\/[^/]+)(?:\/|$)|^next-/

export const code = (text: string): string => `\`${text}\``
export const importedFrom = (name: string, from: string): string => `${code(name)} (${code(from)})`
export const capital = (word: string): string => word[0]!.toUpperCase() + word.slice(1)
export const used = (masked: string, name: string): boolean =>
  new RegExp(`(?<![\\w$.])${name.replace(/\$/g, "\\$")}(?![\\w$])`).test(masked)

/** A file convention, at the root of `app/` or `pages/` and under `src/`: the first row whose glob matches a file is its row. */
function files(
  list: Array<{ glob: string; hamur: string; status?: Status; note?: string; to?: string }>,
): MigrationRow[] {
  return ["", "src/"].flatMap((prefix) =>
    list.map(({ glob, hamur, status = "manual", note, to }): MigrationRow => {
      const row: MigrationRow = {
        match: { kind: "file", glob: `${prefix}${glob}` },
        hamur: status === "none" ? "–" : code(hamur),
        status,
      }
      if (note !== undefined) row.note = note
      if (to !== undefined) row.rewrite = { kind: "move", to }
      return row
    }),
  )
}

/** The imports of one Next specifier: a binding named `name` (`undefined`: every binding), and the Hamur name it becomes. */
export function imports(
  from: string,
  list: Array<{ name?: string; hamur?: string; status: Status; note?: string; rewrite?: Rewrite }>,
): MigrationRow[] {
  return list.map(({ name, hamur = "–", status, note, rewrite }): MigrationRow => {
    const row: MigrationRow = {
      match: name === undefined ? { kind: "import", from } : { kind: "import", from, name },
      hamur,
      status,
    }
    if (note !== undefined) row.note = note
    if (rewrite !== undefined) row.rewrite = rewrite
    return row
  })
}

export function configKeys(list: Array<{ key: string; to?: string; status: Status; note: string }>): MigrationRow[] {
  return list.map(({ key, to, status, note }): MigrationRow => ({
    match: { kind: "config", key },
    hamur: to === undefined ? "–" : code(to),
    status,
    note,
  }))
}

export function exported(
  list: Array<{ name: string; hamur?: string; status: Status; note: string; transform?: string; files?: RegExp }>,
): MigrationRow[] {
  return list.map(({ name, hamur, status, note, transform, files }): MigrationRow => {
    const match: MigrationRow["match"] = files ? { kind: "export", name, files } : { kind: "export", name }
    const row: MigrationRow = { match, hamur: hamur ?? "–", status, note }
    if (transform !== undefined) row.rewrite = { kind: "transform", name: transform }
    return row
  })
}

/** `start`–`end` with the whole lines it stands on, when nothing else does. */
function wholeLines(source: string, start: number, end: number): { start: number; end: number } {
  const from = source.lastIndexOf("\n", start - 1) + 1
  const eol = source.indexOf("\n", end)
  const to = eol === -1 ? source.length : eol
  if (!/^[ \t]*$/.test(source.slice(from, start)) || !/^[ \t\r]*$/.test(source.slice(end, to))) return { start, end }
  return { start: from, end: eol === -1 ? to : to + 1 }
}

/** `masked` with every import statement blanked, so a name found in it is a use. */
export function withoutImports(masked: string, statements: ImportStatement[]): string {
  let out = masked
  for (const statement of statements)
    out =
      out.slice(0, statement.start) +
      out.slice(statement.start, statement.end).replace(/[^\n]/g, " ") +
      out.slice(statement.end)
  return out
}

/** The local names an import statement binds; for `import type { A, B as C }`, read from its clause. */
export function namesOf(source: string, statement: ImportStatement): string[] {
  if (!statement.typeOnly || !statement.clause) return statement.bindings.map((binding) => binding.local)
  const clause = source.slice(statement.clause.start, statement.clause.end).replace(/^\s*type\b/, "")
  return clause
    .replace(/[{}]/g, ",")
    .split(",")
    .map((part) => part.trim().split(/\s+/).at(-1) ?? "")
    .filter((name) => /^[A-Za-z_$][\w$]*$/.test(name) && name !== "type")
}

const TOP_LEVEL =
  /(?<![\w$.])(?:function\s*\*?\s*|class\s+|(?:const|let|var|interface|type|enum)\s+)([A-Za-z_$][\w$]*)/g

/** The names masked code declares outside every brace. */
export function topLevel(masked: string): Set<string> {
  const depth: number[] = []
  let level = 0
  for (let i = 0; i < masked.length; i++) {
    if (masked[i] === "}") level--
    depth.push(level)
    if (masked[i] === "{") level++
  }
  const names = new Set<string>()
  for (const found of masked.matchAll(TOP_LEVEL)) if (depth[found.index] === 0) names.add(found[1]!)
  return names
}

export const CONTINUES_AFTER = /[=|&,<(:?.]$/
export const CONTINUES_BEFORE = /^[|&=.?:<>,)\]}]/

/** The offsets of the top-level `type` or `interface` declaration of `name`, with an `export` before it and its `;`. */
export function typeDeclaration(masked: string, name: string): { start: number; end: number } | undefined {
  const found = new RegExp(
    `(?<![\\w$.])(?:export\\s+)?(?:declare\\s+)?(type|interface)\\s+${name.replace(/\$/g, "\\$")}(?![\\w$])`,
  ).exec(masked)
  if (!found) return undefined
  let depth = 0
  for (let i = found.index + found[0].length; i < masked.length; i++) {
    const c = masked[i]!
    if (c === "(" || c === "[" || c === "{" || (c === "<" && found[1] === "type")) depth++
    else if (c === ")" || c === "]" || c === "}" || (c === ">" && masked[i - 1] !== "=" && found[1] === "type")) {
      depth--
      if (depth === 0 && c === "}" && found[1] === "interface") return { start: found.index, end: i + 1 }
    } else if (depth === 0 && c === ";") return { start: found.index, end: i + 1 }
    else if (depth === 0 && c === "\n" && found[1] === "type") {
      const before = masked.slice(found.index, i).trimEnd()
      const after = masked.slice(i).trimStart()
      if (!CONTINUES_AFTER.test(before) && !CONTINUES_BEFORE.test(after)) return { start: found.index, end: i }
    }
  }
  return depth === 0 ? { start: found.index, end: masked.length } : undefined
}

const SHAPES =
  "returns a value that is not `{ props }`, `{ notFound: true }` or `{ redirect }` written in place; move it to a handler by hand"
const CONTEXT_FIELDS = [
  "req",
  "res",
  "resolvedUrl",
  "locale",
  "locales",
  "defaultLocale",
  "preview",
  "previewData",
  "draftMode",
]
const functionDeclaration = (name: string): RegExp =>
  new RegExp(`^export\\s+(?:async\\s+)?function\\s+${name.replace(/\$/g, "\\$")}\\s*\\(`)
const constDeclaration = (name: string): RegExp =>
  new RegExp(`^export\\s+const\\s+${name.replace(/\$/g, "\\$")}\\s*(:[^=]*)?=\\s*`)
const FUNCTION_VALUE = /^(?:async\s*)?(?:function\b\s*(?:[A-Za-z_$][\w$]*)?\s*)?\(/

export interface Declaration {
  /** The statement, from `export` to its end. */
  end: number
  params: { open: number; close: number }
  body: { open: number; close: number }
  /** The edits that make the statement a declaration of the module, without `export` and a type. */
  edits: Edit[]
}

/** The end of the expression that starts at `from`: its `;`, the bracket around it, or the line break after which no line goes on with it. */
function expressionEnd(masked: string, from: number): number {
  let depth = 0
  for (let i = from; i < masked.length; i++) {
    const c = masked[i]!
    if ("([{".includes(c)) depth++
    else if (")]}".includes(c) && depth-- === 0) return i
    else if (depth === 0 && c === ";") return i
    else if (depth === 0 && c === "\n") {
      const before = masked.slice(from, i).trimEnd()
      if (before && !CONTINUES_AFTER.test(before) && !CONTINUES_BEFORE.test(masked.slice(i).trimStart())) return i
    }
  }
  return masked.length
}

/** `export const getServerSideProps = async (ctx) => { … }` or `export async function getServerSideProps(ctx) { … }`, at `at`; `name` is another exported function's, which may be an arrow function with an expression for its body. */
export function declarationAt(masked: string, at: number, name?: string): Declaration | undefined {
  const text = masked.slice(at)
  const edits: Edit[] = [{ start: at, end: at + /^export\s+/.exec(text)![0].length, text: "" }]
  let open: number
  let arrow = false
  const declared = functionDeclaration(name ?? "getServerSideProps").exec(text)
  if (declared) open = at + declared[0].length - 1
  else {
    const constant = constDeclaration(name ?? "getServerSideProps").exec(text)
    if (!constant) return undefined
    if (constant[1]) {
      const start = at + constant[0].indexOf(constant[1])
      edits.push({ start, end: start + constant[1].length, text: " " })
    }
    const value = at + constant[0].length
    const head = FUNCTION_VALUE.exec(masked.slice(value))
    if (!head) return undefined
    open = value + head[0].length - 1
    arrow = !head[0].includes("function")
  }
  const close = closing(masked, open)
  if (close === -1) return undefined
  const before = (arrow ? /^\s*(?::[^=]*?)?=>\s*\{/ : /^\s*\{/).exec(masked.slice(close + 1))
  if (!before) {
    const expression = name !== undefined && arrow && /^\s*(?::[^=]*?)?=>\s*/.exec(masked.slice(close + 1))
    if (!expression) return undefined
    const start = close + 1 + expression[0].length
    const last = expressionEnd(masked, start)
    return {
      end: last + (masked[last] === ";" ? 1 : 0),
      params: { open, close },
      body: { open: start - 1, close: last },
      edits,
    }
  }
  const body = close + before[0].length
  const end = closing(masked, body)
  if (end === -1) return undefined
  return {
    end: end + 1 + (/^[ \t]*;/.exec(masked.slice(end + 1))?.[0].length ?? 0),
    params: { open, close },
    body: { open: body, close: end },
    edits,
  }
}

/** The value of each member of an object literal: `key: value`, or `key` alone. */
function entriesOf(
  source: string,
  masked: string,
  open: number,
): Map<string, { text: string; at: number }> | undefined {
  const close = closing(masked, open)
  if (close === -1) return undefined
  const result = new Map<string, { text: string; at: number }>()
  for (const member of members(masked, open, close)) {
    const keyed = /^\s*([A-Za-z_$][\w$]*)\s*(:)?/.exec(masked.slice(member.start, member.end))
    if (!keyed) return undefined
    if (!keyed[2]) {
      if (masked.slice(member.start, member.end).trim() !== keyed[1]) return undefined
      result.set(keyed[1]!, { text: keyed[1]!, at: member.start + keyed[0].indexOf(keyed[1]!) })
      continue
    }
    const start = member.start + keyed[0].length
    result.set(keyed[1]!, {
      text: source.slice(start, member.end).trim(),
      at: start + masked.slice(start, member.end).search(/\S/),
    })
  }
  return result
}

/** `return { props }`, `{ notFound: true }` or `{ redirect: { destination, permanent } }` at `at`, as Hamur writes it. */
function returned(
  source: string,
  masked: string,
  at: number,
): { edit: Edit; needs: "createError" | "redirect" | undefined } | undefined {
  const open = at + 6 + masked.slice(at + 6).search(/\S/)
  if (masked[open] !== "{") return undefined
  const entries = entriesOf(source, masked, open)
  if (!entries || entries.size !== 1) return undefined
  const end = closing(masked, open) + 1
  const [key, value] = [...entries][0]!
  if (key === "props") return { edit: { start: at, end, text: `return ${value.text}` }, needs: undefined }
  if (key === "notFound" && value.text === "true")
    return { edit: { start: at, end, text: "throw createError({ status: 404 })" }, needs: "createError" }
  if (key !== "redirect" || masked[value.at] !== "{") return undefined
  const target = entriesOf(source, masked, value.at)
  const destination = target?.get("destination")?.text
  if (
    !target ||
    destination === undefined ||
    [...target.keys()].some((name) => !["destination", "permanent", "statusCode"].includes(name))
  )
    return undefined
  if (!isAppPath(destination)) return undefined
  const permanent = target.get("permanent")?.text
  const status =
    target.get("statusCode")?.text ?? (permanent === "true" ? "308" : permanent === "false" ? "307" : undefined)
  if (status === undefined || !/^\d+$/.test(status)) return undefined
  return { edit: { start: at, end, text: `throw redirect(${destination}, ${status})` }, needs: "redirect" }
}

/** The bodies of the functions written inside `open`–`close`, whose `return`s are their own. */
function nestedBodies(masked: string, open: number, close: number): Array<[number, number]> {
  const bodies: Array<[number, number]> = []
  for (const found of masked.slice(open + 1, close).matchAll(/=>\s*\{|(?<![\w$.])function\b[^{;]*\{/g)) {
    const start = open + 1 + found.index + found[0].length - 1
    bodies.push([start, closing(masked, start)])
  }
  return bodies
}

/** The page component `export default function Page(props)`, or `function Page` exported by `export default Page`: where its parameters and body are. */
function componentAt(masked: string): { open: number; close: number; body: number } | undefined {
  let head = /(?<![\w$.])export\s+default\s+(?:async\s+)?function\b\s*(?:[A-Za-z_$][\w$]*)?\s*\(/.exec(masked)
  if (!head) {
    const name = /(?<![\w$.])export\s+default\s+([A-Za-z_$][\w$]*)\s*;?[ \t]*(?:\r?\n|$)/.exec(masked)?.[1]
    head =
      name === undefined
        ? null
        : new RegExp(`(?<![\\w$.])function\\s+${name.replace(/\$/g, "\\$")}\\s*\\(`).exec(masked)
  }
  if (!head) return undefined
  const open = head.index + head[0].length - 1
  const close = closing(masked, open)
  const body = close === -1 ? undefined : /^\s*\{/.exec(masked.slice(close + 1))
  return body ? { open, close, body: close + body[0].length } : undefined
}

/** The edits that make the component take its props from `useData()`, which the reads of the page then get as their argument: `({ post }: Props)` becomes `const { post } = useData<Props>();`. */
function propsToData(source: string, masked: string): { edits: Edit[]; data: boolean; type: string } | string {
  const component = componentAt(masked)
  if (!component)
    return "the page component is not a function declaration; read its props with `useData(reads)` by hand"
  const { open, close, body } = component
  const inside = masked.slice(open + 1, close)
  const first = inside.search(/\S/)
  if (first === -1) return { edits: [], data: false, type: "" }
  const start = open + 1 + first
  const patternEnd =
    masked[start] === "{"
      ? closing(masked, start) + 1
      : start + (/^[A-Za-z_$][\w$]*/.exec(masked.slice(start))?.[0].length ?? 0)
  const rest = patternEnd > start ? /^\s*(:)?/.exec(masked.slice(patternEnd, close)) : null
  if (!rest || (!rest[1] && masked.slice(patternEnd, close).trim()))
    return "the page component takes more than its props; read them with `useData(reads)` by hand"
  const typeAt = rest[1] ? patternEnd + rest[0].length : undefined
  const type = typeAt === undefined ? undefined : source.slice(typeAt, close).trim()
  const typed = type !== undefined && !used(masked.slice(typeAt!, close), "getServerSideProps")
  const indent = /^[ \t]*\r?\n([ \t]*)\S/.exec(source.slice(body + 1))
  if (!indent) return "the page component's body starts on its first line; read its props with `useData(reads)` by hand"
  return {
    edits: [
      { start: open + 1, end: close, text: "" },
      {
        start: body + 1,
        end: body + 1,
        text: `\n${indent[1]}const ${source.slice(start, patternEnd)} = useData${typed ? `<${type}>` : ""}();`,
      },
    ],
    data: true,
    type: typeAt === undefined ? "" : masked.slice(typeAt, close),
  }
}

/** The removal of each declaration only the type of the props used, which `useData(reads)` has from the handler; an exported one stays. */
function unusedTypes(source: string, outside: string, edits: Edit[], type: string): Edit[] {
  const removals: Edit[] = []
  let rest = outside
  const blank = ({ start, end }: { start: number; end: number }) => {
    rest = rest.slice(0, start) + rest.slice(start, end).replace(/[^\n]/g, " ") + rest.slice(end)
  }
  for (const edit of edits) blank(edit)
  const names: string[] = type.match(/(?<![\w$.])[A-Za-z_$][\w$]*/g) ?? []
  for (const name of names) {
    const range = typeDeclaration(rest, name)
    if (!range || /^export\b/.test(rest.slice(range.start))) continue
    if (used(rest.slice(0, range.start) + rest.slice(range.end), name)) continue
    names.push(...(rest.slice(range.start, range.end).match(/(?<![\w$.])[A-Za-z_$][\w$]*/g) ?? []))
    blank(range)
    const lines = wholeLines(source, range.start, range.end)
    const gap = /^[ \t]*\r?\n/.exec(source.slice(lines.end))
    removals.push({ start: lines.start, end: lines.end + (gap?.[0].length ?? 0), text: "" })
  }
  return removals
}

/** Why a page cannot take its data from the adapter's `useData`: the name is in it already. */
export function namesUseData(source: string, masked: string): string | undefined {
  const statements = parseImports(source, masked)
  return used(withoutImports(masked, statements), "useData") ||
    statements.some((statement) => namesOf(source, statement).includes("useData"))
    ? "the page has a `useData` of its own; rename it, or write the handler and the `reads` by hand"
    : undefined
}

/** `getServerSideProps` becomes a `GET` handler of `server/`, which the page names in its `reads`; its component takes the props from `useData(reads)`. */
function serverSideProps(file: SourceFile): FixResult {
  const { source, masked, path } = file
  const at = exportsOf(masked).find((entry) => entry.name === "getServerSideProps")?.at ?? 0
  const leave = (reason: string): FixResult => ({ edits: [], left: [{ at, reason }] })
  const page = /^(?:src\/)?pages\/(.+)\.[cm]?[jt]sx?$/.exec(path)?.[1]
  if (page === undefined || page.startsWith("api/"))
    return leave("not a page of `pages/`; move it to a handler by hand")
  const declaration = declarationAt(masked, at)
  if (!declaration) return leave("not a function written in place; move it to a handler by hand")
  const { params, body } = declaration
  const param = masked.slice(params.open + 1, params.close).trim()
  const pattern = param.startsWith("{") ? masked.slice(params.open, params.close) : ""
  const contextName = /^[A-Za-z_$][\w$]*/.exec(param)?.[0]
  const reads = CONTEXT_FIELDS.find((field) =>
    pattern
      ? used(pattern.slice(0, pattern.lastIndexOf("}") + 1), field)
      : contextName !== undefined &&
        new RegExp(`(?<![\\w$.])${contextName.replace(/\$/g, "\\$")}\\.${field}(?![\\w$])`).test(
          masked.slice(body.open, body.close),
        ),
  )
  if (reads) return leave(`reads \`${reads}\` of the context; read the request from \`event\` in a handler by hand`)
  const statements = parseImports(source, masked)
  const outside = withoutImports(masked, statements)
  let text = masked.slice(at, declaration.end)
  for (const edit of declaration.edits)
    text = text.slice(0, edit.start - at) + " ".repeat(edit.end - edit.start) + text.slice(edit.end - at)
  const own = [...topLevel(outside)].find((name) => name !== "getServerSideProps" && used(text, name))
  if (own) return leave(`uses \`${own}\`, declared in the page; move it to a handler by hand`)
  const handler = `load${page
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map(capital)
    .join("")}`
  const serverPath = `server/pages/${page}.ts`
  const copied: string[] = []
  for (const statement of statements) {
    const names = namesOf(source, statement).filter((name) => used(text, name))
    if (!names.length) continue
    if (SPECIFIERS.test(statement.specifier))
      return leave(`uses \`${names[0]}\` of \`${statement.specifier}\`; move it to a handler by hand`)
    const written = source.slice(statement.start, statement.end)
    let specifier = statement.specifier
    if (specifier.startsWith(".")) {
      specifier = posix.relative(posix.dirname(serverPath), posix.join(posix.dirname(path), specifier))
      if (!specifier.startsWith(".")) specifier = `./${specifier}`
    }
    const quote = /\bfrom\s*["']/.exec(masked.slice(statement.start, statement.end))!
    const quoted = quote.index + quote[0].length
    copied.push(written.slice(0, quoted) + specifier + written.slice(quoted + statement.specifier.length))
  }
  const local: Edit[] = [...declaration.edits]
  const needs = new Set<string>()
  const nested = nestedBodies(masked, body.open, body.close)
  const returns = [...masked.slice(body.open, body.close).matchAll(/(?<![\w$.])return(?![\w$])/g)]
    .map((found) => body.open + found.index)
    .filter((offset) => !nested.some(([start, end]) => offset > start && offset < end))
  if (!returns.length) return leave(SHAPES)
  for (const offset of returns) {
    const rewritten = returned(source, masked, offset)
    if (!rewritten) return leave(SHAPES)
    local.push(rewritten.edit)
    if (rewritten.needs) needs.add(rewritten.needs)
  }
  const component = propsToData(source, masked)
  if (typeof component === "string") return leave(component)
  const taken = component.data ? namesUseData(source, masked) : undefined
  if (taken) return leave(taken)
  const removed = wholeLines(source, at, declaration.end)
  if (removed.end > declaration.end && /^[ \t]*\r?\n/.test(source.slice(removed.end)))
    removed.end += /^[ \t]*\r?\n/.exec(source.slice(removed.end))![0].length
  const edits: Edit[] = [{ ...removed, text: "" }, ...component.edits]
  edits.push(...unusedTypes(source, outside, edits, component.type))
  const after = applyEdits(source, edits)
  const afterMasked = mask(after, { jsx: jsxOf(path) })
  const afterOutside = withoutImports(afterMasked, parseImports(after, afterMasked))
  const unused: NonNullable<FixResult["unused"]> = []
  for (const statement of statements) {
    const gone = namesOf(source, statement).filter((name) => used(outside, name) && !used(afterOutside, name))
    if (!gone.length) continue
    if (!statement.typeOnly) for (const name of gone) unused.push({ at: statement.start, name })
    else if (namesOf(source, statement).every((name) => !used(afterOutside, name))) unused.push({ at: statement.start })
  }
  const shifted = local.map((edit) => ({ start: edit.start - at, end: edit.end - at, text: edit.text }))
  const hamurImports = [
    needs.has("redirect") ? `import { redirect } from "${APP}";` : undefined,
    `import { ${needs.has("createError") ? "createError, " : ""}defineHandler } from "${SERVER}";`,
  ].filter((line) => line !== undefined)
  const serverText = `${[...hamurImports, ...copied].join("\n")}\n\n${applyEdits(source.slice(at, declaration.end), shifted)}\n\nexport const ${handler} = defineHandler({ method: "GET", handler: getServerSideProps });\n`
  const shown = pageRead({
    path,
    page: `${page}${posix.extname(path)}`,
    library: "react",
    handler,
    masked,
    declaration,
    like: source,
  })
  if (typeof shown === "string") return leave(shown)
  return {
    edits,
    left: [],
    imports: component.data ? [{ from: REACT, name: "useData" }] : [],
    unused,
    files: [{ path: serverPath, text: serverText, door: [handler] }],
    page: shown,
    note: HANDLER_ADDRESS,
  }
}

/** A JSX element's string attributes, `name="value"`, as object members; `undefined` when one is not a plain string. */
function attributes(text: string): string | undefined {
  const pairs: string[] = []
  let rest = text.trim()
  while (rest) {
    const pair = /^([A-Za-z][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')\s*/.exec(rest)
    if (!pair) return undefined
    pairs.push(
      `${/^[A-Za-z_$][\w$]*$/.test(pair[1]!) ? pair[1] : JSON.stringify(pair[1])}: ${JSON.stringify(pair[2] ?? pair[3])}`,
    )
    rest = rest.slice(pair[0].length)
  }
  return pairs.length ? `{ ${pairs.join(", ")} }` : undefined
}

/** The `useHead` input of a `<Head>` element's children: `<title>`, `<meta>` and `<link>` only. */
function headInput(source: string): string | undefined {
  const keys: { title?: string; meta: string[]; link: string[] } = { meta: [], link: [] }
  let rest = source.trim()
  while (rest) {
    const title = /^<title>([\s\S]*?)<\/title>\s*/.exec(rest)
    if (title) {
      const inner = title[1]!.trim()
      const expression = /^\{([^{}]*)\}$/.exec(inner)
      if (keys.title !== undefined || (!expression && /[{}<>&]/.test(inner))) return undefined
      keys.title = expression ? expression[1]!.trim() : JSON.stringify(inner.replace(/\s+/g, " "))
      rest = rest.slice(title[0].length)
      continue
    }
    const tag = /^<(meta|link)\b([^<>]*?)\/>\s*/.exec(rest)
    const object = tag && attributes(tag[2]!)
    if (!tag || !object) return undefined
    keys[tag[1] as "meta" | "link"].push(object)
    rest = rest.slice(tag[0].length)
  }
  const parts = [
    keys.title === undefined ? undefined : `title: ${keys.title}`,
    keys.meta.length ? `meta: [${keys.meta.join(", ")}]` : undefined,
    keys.link.length ? `link: [${keys.link.join(", ")}]` : undefined,
  ].filter(Boolean)
  return parts.length ? `{ ${parts.join(", ")} }` : undefined
}

const NOT_A_HOOK = new Set(["if", "for", "while", "switch", "catch", "with"])

/** The `return` whose JSX holds the element at `at`, when it is a statement of the component's own body, so a hook may go before it. */
function returnBefore(masked: string, at: number): number | undefined {
  const found = [...masked.slice(0, at).matchAll(/(?<![\w$.])return(?![\w$])/g)].at(-1)
  if (!found) return undefined
  const between = masked.slice(found.index, at)
  if (
    /=>|(?<![\w$.])function(?![\w$])/.test(between) ||
    (between.match(/\{/g)?.length ?? 0) !== (between.match(/\}/g)?.length ?? 0)
  )
    return undefined
  let depth = 0
  let open = found.index - 1
  for (; open >= 0; open--) {
    if (masked[open] === "}") depth++
    else if (masked[open] === "{" && depth-- === 0) break
  }
  if (open < 0) return undefined
  const head = masked.slice(0, open).trimEnd()
  if (!head.endsWith("=>") && head.endsWith(")")) {
    let level = 0
    let index = head.length - 1
    for (; index >= 0; index--) {
      if (head[index] === ")") level++
      else if (head[index] === "(" && --level === 0) break
    }
    const word = /([A-Za-z_$][\w$]*)\s*$/.exec(head.slice(0, index))?.[1]
    if (word === undefined || NOT_A_HOOK.has(word)) return undefined
  } else if (!head.endsWith("=>")) return undefined
  return found.index
}

/** `@/…` of the `paths` of `tsconfig.json` becomes the path relative to the file, which the moves of files then follow as for every relative import. */
function alias(file: SourceFile): FixResult {
  const { source, masked } = file
  const result: FixResult = { edits: [], left: [] }
  const starts = new Map(
    importsOf(file)
      .flat()
      .map((statement) => [statement.specifier, statement.start]),
  )
  for (const quote of specifierQuotes(file)) {
    const end = masked.indexOf(masked[quote]!, quote + 1)
    const specifier = source.slice(quote + 1, end)
    if (!specifier.startsWith("@/")) continue
    const entry = file.aliases?.find((candidate) => candidate.prefix === "@/")
    if (!entry) {
      const at = starts.get(specifier)
      if (at !== undefined)
        result.left.push({
          at,
          reason: "`paths` of `tsconfig.json` has no `@/*` that maps to one folder; write the path by hand",
        })
      continue
    }
    const relative = posix.relative(posix.dirname(file.path), posix.join(entry.dir, specifier.slice(2))) || "."
    result.edits.push({ start: quote + 1, end, text: relative.startsWith(".") ? relative : `./${relative}` })
  }
  return result
}

/** Each `<Head>` of `next/head` in JSX becomes a `useHead({ … })` call before the `return` that renders it. */
function head(file: SourceFile): FixResult {
  const { source, masked } = file
  const statement = parseImports(source, masked).find((candidate) => candidate.specifier === "next/head")
  const at = statement?.start ?? 0
  const leave = (reason: string): FixResult => ({ edits: [], left: [{ at, reason }] })
  const name = statement?.bindings.find((binding) => binding.kind === "default")?.local
  if (!statement || !name) return leave("`next/head` is not imported by its default export; write `useHead` by hand")
  const edits: Edit[] = []
  const spans: Array<[number, number]> = []
  for (const tag of masked.matchAll(new RegExp(`<${name.replace(/\$/g, "\\$")}(?=[\\s/>])`, "g"))) {
    const openEnd = masked.indexOf(">", tag.index) + 1
    if (
      !openEnd ||
      masked
        .slice(tag.index + 1 + name.length, openEnd - 1)
        .replace(/\/$/, "")
        .trim()
    )
      return leave(`a \`<${name}>\` with attributes; write \`useHead\` by hand`)
    const self = masked[openEnd - 2] === "/"
    // `mask` reads the `/` of a JSX closing tag as a regular expression and blanks the rest of its line, so the tag is found in `source`.
    let close = self ? openEnd : source.indexOf(`</${name}>`, openEnd)
    while (!self && close !== -1 && masked[close] !== "<") close = source.indexOf(`</${name}>`, close + 1)
    if (close === -1) return leave(`a \`<${name}>\` without its closing tag; write \`useHead\` by hand`)
    const end = self ? openEnd : close + name.length + 3
    const input = self ? undefined : headInput(source.slice(openEnd, close))
    if (!self && input === undefined)
      return leave(
        `a \`<${name}>\` that holds more than \`<title>\`, \`<meta>\` and \`<link>\`; write \`useHead\` by hand`,
      )
    const previous = masked.slice(0, tag.index).trimEnd().at(-1)
    const following = masked.slice(end).trimStart()[0]
    const ret = returnBefore(masked, tag.index)
    if (previous !== ">" || following !== "<" || ret === undefined)
      return leave(`a \`<${name}>\` that is not a child of the JSX a component returns; write \`useHead\` by hand`)
    const line = source.lastIndexOf("\n", ret - 1) + 1
    const indent = source.slice(line, ret)
    if (!/^[ \t]*$/.test(indent))
      return leave(`a \`<${name}>\` returned after other code on the line; write \`useHead\` by hand`)
    const span = wholeLines(source, tag.index, end)
    edits.push({ ...span, text: "" })
    spans.push([span.start, span.end])
    if (input !== undefined) edits.push({ start: line, end: line, text: `${indent}useHead(${input});\n` })
  }
  const rest = masked
    .split("")
    .map((char, index) =>
      (index >= statement.start && index < statement.end) || spans.some(([start, end]) => index >= start && index < end)
        ? " "
        : char,
    )
    .join("")
  if (used(rest, name)) return leave(`\`${name}\` is used other than as an element; write \`useHead\` by hand`)
  return {
    edits,
    left: [],
    imports: edits.some((edit) => edit.text) ? [{ from: REACT, name: "useHead" }] : [],
    unused: [{ at: statement.start, name }],
  }
}

/** Whether the text of a redirect target is a string or a template that starts with an app path: `"/pricing"`, `` `/sign-up?next=${to}` ``. */
const isAppPath = (text: string): boolean => /^(["'`])\/(?!\/)/.test(text.trim())

/** Whether a statement may start at `at` of masked code, so that `throw` may stand there. */
function startsStatement(masked: string, at: number): boolean {
  const before = masked.slice(0, at).trimEnd()
  if (before === "" || /[;})]$|(?<![\w$.])(?:else|do)$/.test(before)) return true
  if (before.endsWith("{")) return /(?:=>|[\w$)]|[;{}])$/.test(before.slice(0, -1).trimEnd())
  return (
    masked.slice(before.length, at).includes("\n") &&
    /[\w$"'`\]]$/.test(before) &&
    !/(?<![\w$.])(?:return|await|void|typeof|new|in|of)$/.test(before)
  )
}

/** Next's `redirect` throws and Hamur's returns the redirect, so each call becomes `throw redirect(…)`; one that stands where `throw` cannot leaves the import as it is. */
const thrown =
  (name: "redirect" | "permanentRedirect") =>
  (file: SourceFile): FixResult => {
    const { source, masked } = file
    const result: Required<Pick<FixResult, "edits" | "left" | "imports" | "unused">> = {
      edits: [],
      left: [],
      imports: [],
      unused: [],
    }
    const statements = parseImports(source, masked)
    const code = withoutImports(masked, statements)
    for (const statement of statements) {
      if (statement.specifier !== "next/navigation") continue
      for (const { imported, local } of statement.bindings) {
        if (imported !== name) continue
        const leave = (reason: string): FixResult => ({ edits: [], left: [{ at: statement.start, reason }] })
        const written = local.replace(/\$/g, "\\$")
        const calls = findCalls(code, [written])
        if (calls.length !== [...code.matchAll(new RegExp(`(?<![\\w$.])${written}(?![\\w$])`, "g"))].length)
          return leave(`\`${local}\` is used other than in a call; Hamur's is thrown: \`throw ${name}(to)\``)
        for (const call of calls) {
          if (members(code, call.open, call.close).length !== 1)
            return leave(`\`${local}\` is called with a type; Hamur's takes a status or options there`)
          if (!isAppPath(source.slice(call.open + 1, call.close)))
            return leave(
              `a call of \`${local}\` has a target that is not a literal app path; Hamur's takes an app path, and another origin needs \`{ external: true }\``,
            )
          const returns = /(?<![\w$.])return[ \t]+$/.exec(code.slice(0, call.start))
          if (returns) result.edits.push({ start: returns.index, end: returns.index + "return".length, text: "throw" })
          else if (startsStatement(code, call.start))
            result.edits.push({ start: call.start, end: call.start, text: "throw " })
          else return leave(`a call of \`${local}\` is part of an expression; Hamur's is thrown: \`throw ${name}(to)\``)
        }
        result.imports.push({ from: APP, name: local === name ? name : `${name} as ${local}` })
        result.unused.push({ at: statement.start, name: local })
      }
    }
    return result
  }

const APP_FILE = /^(src\/)?app\/(?:(.+)\/)?([^/]+)$/
const SEGMENT_FILE = /^(?:page|layout|loading|error|not-found|template|default)\.[jt]sx?$/
const PARAM = /^(?:\[[A-Za-z_]\w*\]|\[\.\.\.[A-Za-z_]\w*\]|\[\[\.\.\.[A-Za-z_]\w*\]\])$/

const PAGES_FILE = /^(src\/)?pages\/(.+)$/
const NOT_A_PAGE = /^(?:api\/|(?:_app|_document|_error|404|500)\.[^/]+$)/

/** Where a file of `pages/` goes: `blog.tsx` beside `blog/` is the layout of `blog/` in Hamur, so it becomes `blog/index.tsx`, and `.js` becomes `.jsx`, which Hamur scans. */
function placePage(path: string, paths: ReadonlySet<string>): { to: string } | undefined {
  const [, src = "", rest = ""] = PAGES_FILE.exec(path) ?? []
  if (rest === "" || NOT_A_PAGE.test(rest)) return undefined
  const stem = rest.replace(/\.[^./]+$/, "")
  const extension = rest.slice(stem.length).replace(/^\.js$/, ".jsx")
  const holds = [...paths].some((other) => other.startsWith(`${src}pages/${stem}/`))
  return { to: `app/pages/${stem}${holds && !/(?:^|\/)index$/.test(stem) ? "/index" : ""}${extension}` }
}

/** Where a file of the App Router goes when its row cannot say it: a page whose folder holds more is the folder's `index`, since `blog.tsx` beside `blog/` is the layout of `blog/`. */
const place: NonNullable<MigrationSource["place"]> = (path, to, paths) => {
  if (to !== undefined && PAGES_FILE.test(path)) return placePage(path, paths)
  const found = APP_FILE.exec(path)
  if (!found) return undefined
  const [, src = "", folder = "", name = ""] = found
  const segments = folder === "" ? [] : folder.split("/")
  if (/\..*\./.test(name) || segments.some((segment) => segment.startsWith("_"))) return false
  const page = name.startsWith("page.")
  const target = (): string => {
    const last = segments.at(-1)
    if (!page || last === undefined) return to!
    const inside = `${src}app/${folder}/`
    const shared =
      /^(?:index$|[(@])|^[^[]*\./.test(last) ||
      [...paths].some(
        (other) =>
          (other !== path && other.startsWith(inside) && SEGMENT_FILE.test(posix.basename(other))) ||
          other.startsWith(`${src}pages/${folder}/`),
      )
    return shared ? to!.replace(/(\.\w+)$/, "/index$1") : to!
  }
  if (src === "" && segments[0] === "pages")
    return page && { to: target(), left: "`app/pages/` holds Hamur's own pages; move it by hand" }
  // Once `app/pages/` is there, `app/error.*` is Hamur's error page.
  if (
    src === "" &&
    folder === "" &&
    name.startsWith("error.") &&
    [...paths].some((other) => other.startsWith("app/pages/"))
  )
    return false
  if (to === undefined) return undefined
  if (segments.some((segment) => /^@|^\(\.{1,3}\)/.test(segment)))
    return { to: target(), left: "a parallel or intercepting route is a slot of its parent page; move it by hand" }
  const strange = segments.find((segment) =>
    segment.startsWith("[") ? !PARAM.test(segment) : !/^\(.*\)$/.test(segment) && /[:?%[\]]/.test(segment),
  )
  if (strange !== undefined)
    return { to: target(), left: `\`${strange}\` is no name of a page folder in Hamur; move it by hand` }
  return { to: target() }
}

/** What a Next.js app uses, and its Hamur equivalent. `apps/web/content/15.5-migrating-from-next.md` agrees row by row (`next.test.ts`). */
export const next: MigrationSource = {
  id: "next",
  name: "Next.js",
  config: ["next.config.ts", "next.config.mts", "next.config.js", "next.config.mjs"],
  packages: ["next"],
  dirs: [""],
  skip: ["node_modules", ".next", "dist", "/public", "/out", "/build"],
  specifiers: SPECIFIERS,
  leave: ["middleware.*", "proxy.*", "src/middleware.*", "src/proxy.*"],
  aliases: true,
  place,
  rows: [
    ...files([
      {
        glob: "app/page.*",
        hamur: "app/pages/index.{ext}",
        status: "same",
        to: "app/pages/index.{ext}",
      },
      {
        glob: "app/**/page.*",
        hamur: "app/pages/{path}.{ext}",
        status: "same",
        to: "app/pages/{path}.{ext}",
      },
      {
        glob: "app/layout.*",
        hamur: "app/layouts/default.{ext}",
        note: "Hamur writes `<html>` and `<body>`; the layout renders what was inside `<body>`",
      },
      {
        glob: "app/**/layout.*",
        hamur: "app/pages/{path}.{ext}",
        note: "a folder's layout is its parent page, which renders `Outlet`; the folder's own page is then its `index`",
      },
      {
        glob: "app/loading.*",
        hamur: "app/pages/_pending.{ext}",
        status: "same",
        to: "app/pages/_pending.{ext}",
      },
      {
        glob: "app/**/loading.*",
        hamur: "app/pages/{path}/_pending.{ext}",
        status: "same",
        to: "app/pages/{path}/_pending.{ext}",
      },
      {
        glob: "app/error.*",
        hamur: "app/pages/_error.{ext}",
        note: "the route boundary of the folder; `reset` and `retry` are `clearError()`",
        to: "app/pages/_error.{ext}",
      },
      {
        glob: "app/**/error.*",
        hamur: "app/pages/{path}/_error.{ext}",
        note: "the route boundary of the folder; `reset` and `retry` are `clearError()`",
        to: "app/pages/{path}/_error.{ext}",
      },
      {
        glob: "app/global-error.*",
        hamur: "app/error.{ext}",
        note: "the app error page; Hamur writes `<html>` and `<body>`, and `reset` and `retry` are `clearError()`",
        to: "app/error.{ext}",
      },
      {
        glob: "app/not-found.*",
        hamur: "app/pages/_not-found.{ext}",
        status: "same",
        to: "app/pages/_not-found.{ext}",
      },
      {
        glob: "app/**/not-found.*",
        hamur: "app/pages/{path}/_not-found.{ext}",
        status: "same",
        to: "app/pages/{path}/_not-found.{ext}",
      },
      {
        glob: "app/template.*",
        hamur: "app/pages/_template.{ext}",
        status: "same",
        to: "app/pages/_template.{ext}",
      },
      {
        glob: "app/**/template.*",
        hamur: "app/pages/{path}/_template.{ext}",
        status: "same",
        to: "app/pages/{path}/_template.{ext}",
      },
      {
        glob: "app/**/route.*",
        hamur: "defineHandler({ route, raw: true })",
        note: "each exported method becomes a handler with that `method`, exported from `server/index.ts`",
      },
      ...["opengraph-image", "twitter-image"].flatMap((name) =>
        ["app", "app/**"].map((dir) => ({
          glob: `${dir}/${name}.*`,
          hamur: "@hamur/og-image",
          note: "a generated image comes from `@hamur/og-image` or a handler route",
        })),
      ),
      ...["sitemap", "robots"].map((name) => ({
        glob: `app/${name}.*`,
        hamur: "@hamur/seo",
        note: "`bun add @hamur/seo`; its options go under `seo`",
      })),
      { glob: "app/manifest.*", hamur: "app.manifest", note: "the manifest is a key of `hamur.config.ts`" },
      ...["middleware.*", "proxy.*"].map((glob) => ({
        glob,
        hamur: "defineServer({ middleware })",
        note: "a request step in `server/index.ts`; `NextResponse.rewrite(url)` becomes `return rewrite(path)` and `NextResponse.redirect(url)` `return redirect(to, 307)`; it does not run on a client navigation, so each handler that a guarded page reads checks the user too",
      })),
      {
        glob: "pages/_app.*",
        hamur: "app/layouts/default.{ext}",
        note: "a layout renders `children`; there is no `Component` or `pageProps`",
      },
      {
        glob: "pages/_document.*",
        hamur: "app.head",
        note: "Hamur writes the document; put the tags and the attributes of `<html>` in `app.head` of `hamur.config.ts`",
      },
      ...["_error", "500"].map((name) => ({
        glob: `pages/${name}.*`,
        hamur: "app/error.{ext}",
        note: "the app error page; it reads the error with `useError()`",
      })),
      { glob: "pages/404.*", hamur: "app/pages/_not-found.{ext}", status: "same", to: "app/pages/_not-found.{ext}" },
      {
        glob: "pages/api/**",
        hamur: "server/api/{path}",
        note: "a `(req, res)` function becomes `defineHandler({ route, raw: true })`, exported from `server/index.ts`",
        to: "server/api/{path}",
      },
      { glob: "pages/**", hamur: "app/pages/{path}", status: "same", to: "app/pages/{path}" },
    ]),
    {
      match: { kind: "file", glob: "next.config.*" },
      hamur: code("hamur.config.ts"),
      status: "manual",
      note: 'with `defineConfig` of `hamur` and `framework: "react"`; each key has a row of its own',
    },
    {
      match: { kind: "dependency", name: "next" },
      hamur: `${code("hamur")}, ${code(REACT)}`,
      status: "manual",
      note: `${code("bun remove next")}, then ${code(`bun add hamur ${REACT}`)}`,
    },
    {
      match: { kind: "directive", name: "use client" },
      hamur: "–",
      status: "none",
      note: "remove it; every component renders on the server and hydrates in the browser",
      rewrite: { kind: "remove" },
    },
    ...["use cache", "use cache: remote", "use cache: private"].map((name): MigrationRow => ({
      match: { kind: "directive", name },
      hamur: code("cache"),
      status: "manual",
      note: "`cache: { maxAge }` on the `GET` handler that reads the data, or an `isr` or `prerender` route rule for the whole page; an answer that depends on who asks has no `cache`",
    })),
    {
      match: { kind: "global", name: "process.env" },
      hamur: code("app/env.ts"),
      status: "manual",
      note: "each variable is an entry of `defineEnv`, read from `#hamur/env/private` on the server; a `NEXT_PUBLIC_` one has `public: true` and comes from `#hamur/env/public`, since `process.env` in client code fails the build",
    },
    {
      match: { kind: "directive", name: "use server" },
      hamur: importedFrom("defineHandler", SERVER),
      status: "manual",
      note: "there is no directive; a handler is an export of `server/index.ts`, and a form posts to it with `Form action={fn}`",
    },
    ...exported([
      {
        name: "getServerSideProps",
        hamur: `${code("reads")} in the page`,
        status: "manual",
        note: "the handler gets `{ params, query }`, the page names it in `export const reads` and takes its props from `useData(reads)`; `{ notFound: true }` and `{ redirect }` become `createError` and `redirect` in the handler",
        transform: "serverSideProps",
      },
      {
        name: "async default",
        hamur: `${code("reads")} in the page`,
        status: "manual",
        note: "move the data read into a `GET` handler in `server/`, name it in `export const reads` of the page or layout and take its data from `useData(reads)`; a `notFound()` or `redirect()` that depends on the data is thrown in the handler and decides the response",
        files: /^(?:src\/)?app\/(?:.+\/)?(?:page|layout)\.[jt]sx?$|^app\/pages\/.+\.[jt]sx$/,
      },
      {
        name: "getStaticProps",
        hamur: `${code("reads")} in the page`,
        status: "manual",
        note: "a `GET` handler the page names in `export const reads`; the page is prerendered for its `entries`; `revalidate` becomes an `isr` route rule, which is no use where the page or its layout shows the signed-in user",
      },
      {
        name: "getStaticPaths",
        hamur: `${code("entries")} in the page`,
        status: "manual",
        note: "`export const entries` is a literal list of the params of each path, or a handler imported from `#server` that returns it; `fallback: false` is `dynamicParams: false` in `meta`",
      },
      {
        name: "generateStaticParams",
        hamur: `${code("entries")} in the page`,
        status: "manual",
        note: "`export const entries` is a literal list of the params of each path, or a handler imported from `#server` that returns it",
      },
      {
        name: "dynamicParams",
        hamur: code("meta.dynamicParams"),
        status: "manual",
        note: "`export const meta = { dynamicParams: false }` in the page, beside its `entries`",
      },
      {
        name: "metadata",
        hamur: importedFrom("useHead", REACT),
        status: "manual",
        note: "a static `metadata` is `useHead` in the page; a root layout's is `app.head`, and `useSeoMeta` writes Open Graph and Twitter tags",
      },
      {
        name: "generateMetadata",
        hamur: importedFrom("useHead", REACT),
        status: "manual",
        note: "`useHead` in the page with the data of its `useData(reads)`",
      },
      {
        name: "revalidate",
        hamur: code("isr"),
        status: "manual",
        note: "an `isr` route rule for the page's path, in seconds; it caches the page for every visitor, so not where the page or its layout shows the signed-in user",
      },
      {
        name: "dynamic",
        status: "none",
        note: "remove it; a page renders on each request unless a route rule prerenders it",
      },
      { name: "runtime", status: "none", note: "remove it; the preset picks the runtime" },
    ]),
    {
      match: { kind: "import", from: "@", below: true },
      hamur: "a path relative to the file",
      status: "manual",
      note: "Hamur has no `@` alias; the path is written relative to the file",
      rewrite: { kind: "transform", name: "alias" },
    },
    ...imports("react", [
      {
        name: "useActionState",
        hamur: importedFrom("useAction", REACT),
        status: "manual",
        note: "`useAction(fn, { initial })` gives `{ state, failure, error, pending }`, not a tuple",
      },
    ]),
    ...imports("react-dom", [
      {
        name: "useFormStatus",
        hamur: importedFrom("useFormStatus", REACT),
        status: "manual",
        note: "it reads the `Form` it is in; `action` is a string",
        rewrite: { kind: "import", from: REACT },
      },
    ]),
    ...imports("next/link", [
      { hamur: importedFrom("Link", REACT), status: "same", rewrite: { kind: "import", from: REACT, name: "Link" } },
      {
        name: "useLinkStatus",
        hamur: importedFrom("useLinkStatus", REACT),
        status: "same",
        rewrite: { kind: "import", from: REACT },
      },
    ]),
    ...imports("next/head", [
      {
        hamur: importedFrom("useHead", REACT),
        status: "manual",
        note: "a hook the component calls, not an element",
        rewrite: { kind: "transform", name: "head" },
      },
    ]),
    ...imports("next/router", [
      {
        name: "useRouter",
        hamur: importedFrom("useRouter", REACT),
        status: "manual",
        note: "`query` is `useRoute().query`; `push` and `replace` take a path",
        rewrite: { kind: "import", from: REACT },
      },
    ]),
    ...imports("next/navigation", [
      {
        name: "useRouter",
        hamur: importedFrom("useRouter", REACT),
        status: "manual",
        note: "`push` and `replace` take a path; `refresh()` re-reads the page's data",
        rewrite: { kind: "import", from: REACT },
      },
      { name: "usePathname", hamur: importedFrom("useRoute", REACT), status: "manual", note: "`useRoute().path`" },
      {
        name: "useSearchParams",
        hamur: importedFrom("useRoute", REACT),
        status: "manual",
        note: "`useRoute().query`, an object",
      },
      { name: "useParams", hamur: importedFrom("useRoute", REACT), status: "manual", note: "`useRoute().params`" },
      {
        name: "redirect",
        hamur: importedFrom("redirect", APP),
        status: "manual",
        note: "thrown in a handler or route middleware, not in a component; 302 where Next answers 307, unless you give the status; another origin needs `{ external: true }`",
        rewrite: { kind: "transform", name: "redirect" },
      },
      {
        name: "permanentRedirect",
        hamur: importedFrom("permanentRedirect", APP),
        status: "manual",
        note: "thrown in a handler or route middleware, not in a component; another origin needs `{ external: true }`",
        rewrite: { kind: "transform", name: "permanentRedirect" },
      },
      {
        name: "notFound",
        hamur: importedFrom("notFound", APP),
        status: "same",
        rewrite: { kind: "import", from: APP },
      },
    ]),
    ...imports("next/headers", [
      {
        name: "cookies",
        hamur: importedFrom("getCookie", SERVER),
        status: "manual",
        note: "takes the event: `getCookie(event, name)`",
      },
      {
        name: "headers",
        hamur: importedFrom("getRequestHeader", SERVER),
        status: "manual",
        note: "takes the event: `getRequestHeader(event, name)`",
      },
    ]),
    ...imports("next/cache", [
      {
        name: "revalidatePath",
        hamur: importedFrom("revalidatePath", SERVER),
        status: "manual",
        note: "it drops the cached answers of the path; the reads of the page run again after a handler succeeds, without a call",
      },
      {
        name: "revalidateTag",
        hamur: importedFrom("revalidateTag", SERVER),
        status: "manual",
        note: '`revalidateTag(tag, "max")` becomes `revalidateTag(tag, { mode: "stale" })`; the tag is in `cache: { tags }` of a `GET` handler or in `cacheTag`',
      },
      {
        name: "updateTag",
        hamur: importedFrom("revalidateTag", SERVER),
        status: "manual",
        note: "`revalidateTag(tag)`: the next read waits for the new value",
      },
      {
        name: "unstable_cache",
        hamur: importedFrom("defineCachedFunction", SERVER),
        status: "manual",
        note: "or `cache` on a `GET` handler",
      },
      ...["cacheLife", "unstable_cacheLife"].map((name) => ({
        name,
        hamur: importedFrom("cacheLife", SERVER),
        status: "manual" as const,
        note: "takes the event: `cacheLife(event, profile)` in a cached `GET` handler, or `cache: { profile }` of it",
      })),
      ...["cacheTag", "unstable_cacheTag"].map((name) => ({
        name,
        hamur: importedFrom("cacheTag", SERVER),
        status: "manual" as const,
        note: "takes the event: `await cacheTag(event, tag)` in a cached `GET` handler, or `cache: { tags }` of it",
      })),
    ]),
    ...imports("next/server", [
      {
        name: "NextResponse",
        hamur: code("Response"),
        status: "manual",
        note: "a plain `Response`; a request step returns `rewrite(path)` or `redirect(to)`",
      },
      { name: "NextRequest", hamur: code("event.request"), status: "manual", note: "a plain `Request`, on the event" },
      {
        name: "after",
        hamur: importedFrom("after", SERVER),
        status: "manual",
        note: "takes the event: `after(event, fn)`",
      },
      {
        name: "connection",
        status: "none",
        note: "remove it; a page renders on each request unless a route rule prerenders it",
      },
    ]),
    ...imports("next/image", [
      {
        hamur: importedFrom("Img", "@hamur/image/react"),
        status: "manual",
        note: "with `@hamur/image` in `use`; `alt` is required",
      },
    ]),
    ...imports("next/script", [
      {
        hamur: importedFrom("Script", "@hamur/scripts/react"),
        status: "manual",
        note: "with `@hamur/scripts` in `use`; `strategy` becomes `trigger`",
      },
    ]),
    ...imports("next/dynamic", [
      {
        hamur: importedFrom("lazy", "react"),
        status: "manual",
        note: "with `Suspense`; `{ ssr: false }` is `ClientOnly`",
      },
    ]),
    ...["next/font/google", "next/font/local"].flatMap((from) =>
      imports(from, [
        {
          hamur: code("@hamur/fonts"),
          status: "manual",
          note: "`bun add @hamur/fonts`; the families go under `fonts` in `hamur.config.ts`",
        },
      ]),
    ),
    ...imports("next/og", [
      {
        name: "ImageResponse",
        hamur: code("@hamur/og-image"),
        status: "manual",
        note: "`bun add @hamur/og-image`; it renders the image from a component",
      },
    ]),
    ...imports("next", [
      { status: "none", note: "Next's types; `useData(reads)` has the type of what the handlers return" },
    ]),
    ...configKeys([
      { key: "basePath", to: "app.baseURL", status: "manual", note: "it ends with `/`" },
      { key: "images", to: "image", status: "manual", note: "with `@hamur/image` in `use`" },
      {
        key: "rewrites",
        to: "routeRules",
        status: "manual",
        note: "each `{ source, destination }` becomes `routeRules[source] = { rewrite: destination }`",
      },
      {
        key: "redirects",
        to: "routeRules",
        status: "manual",
        note: "each `{ source, destination }` becomes `routeRules[source] = { redirect: destination }`, 307 as `permanent: false`, and `permanent: true` is `status: 308`; a target with no `**` or `:name` drops the query, which Next keeps",
      },
      { key: "headers", to: "routeRules", status: "manual", note: "`headers` on a rule" },
      { key: "env", to: "runtimeConfig.public", status: "manual", note: "read with `useRuntimeConfig()`" },
      { key: "output", to: "preset", status: "manual", note: '`"export"` is the `static` preset' },
      {
        key: "i18n",
        to: "i18n",
        status: "manual",
        note: "with `@hamur/i18n` in `use`; messages use ICU MessageFormat",
      },
      ...["webpack", "turbopack"].map((key) => ({
        key,
        to: "build",
        status: "manual" as const,
        note: "`build` holds `Bun.build` options, not webpack or Turbopack",
      })),
      {
        key: "experimental.serverActions.bodySizeLimit",
        to: "server.maxBodySize",
        status: "manual",
        note: "the default is 1 MiB",
      },
      {
        key: "experimental.serverActions.allowedOrigins",
        to: "server.originCheck.allow",
        status: "manual",
        note: "the origins a form may post from besides the app's own",
      },
      {
        key: "trailingSlash",
        to: "app.trailingSlash",
        status: "manual",
        note: '`true` is `"always"`, and Next\'s default is `"redirect"`',
      },
      ...["cacheComponents", "partialPrefetching"].map((key) => ({
        key,
        status: "none" as const,
        note: "remove it; a page renders on each request, and `cache` of a handler or a route rule says what is kept",
      })),
      { key: "reactStrictMode", to: "react.strictMode", status: "manual", note: "`true` when it is not set" },
      {
        key: "cacheLife",
        to: "server.cache.profiles",
        status: "manual",
        note: "a profile is `{ maxAge, staleMaxAge, clientMaxAge }`, in seconds",
      },
    ]),
  ],
  transforms: {
    serverSideProps,
    head,
    alias,
    redirect: thrown("redirect"),
    permanentRedirect: thrown("permanentRedirect"),
  },
  renames: { nextLinkHref },
}
