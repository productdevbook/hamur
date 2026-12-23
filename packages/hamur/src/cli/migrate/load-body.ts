import { posix } from "node:path"
import { closing, identifiers, mask, members, parseImports, type ImportStatement } from "../../build/source-scan.ts"
import { clauseText } from "./engine.ts"
import {
  awaitsOf,
  contextOf,
  functionOf,
  LeftError,
  nestedFunctions,
  operandEnd,
  peeled,
  returnsOf,
  statementsOf,
  trimmed,
  usageOf,
  usesOf,
  wordAt,
  type LoadFile,
  type Span,
  type Statement,
  type Usage,
} from "./load-file.ts"
import { answerHeaders } from "./load-headers.ts"
import { initialOf, isDoor, pendingOf, resultsOf, unknownIn, type AppFiles } from "./load-kinds.ts"
import { QUOTE, styleOf, type PageRead, type Shape } from "./load-page.ts"

/** What the body of a load file is. */
export type LoadKind =
  "handler" | "wrapped" | "logic" | "local" | "throws" | "constants" | "entries" | "app" | "module" | "fetch"

export interface DoorHandler {
  /** The file of the definition, from the app's root, and the name it exports it under. */
  file: string
  exported: string
  /** Why no read takes it. */
  problem?: string
}

export interface LoadPlace {
  files: AppFiles
  door: ReadonlyMap<string, DoorHandler>
  /** The params of the route as `param()` writes them; `undefined` for a layout, which has those of every page. */
  params?: string[]
  /** Why the params, or the query, of the page are not the values a source gives. */
  noParams?: string
  noQuery?: string
  /** `BlogSlug`, for the names of the handlers. */
  pascal: string
  /** The server file, from the app's root. */
  target: string
  /** Why a fixed redirect cannot be the page's `meta.redirect`. */
  noRedirect?: string
  /** Why the code of a load cannot become a handler. */
  noHandler?: string
  /** What stood before the load and does not stand before the address of its handler. */
  guards?: string
}

export interface LoadPlan {
  reads: PageRead[]
  shape: Shape
  entries?: { list: string } | { fn: string }
  dynamicParams?: string
  redirect?: string
  /** The server file, with the handlers it exports. */
  server?: { text: string; names: string[] }
  /** The types the server file exports. */
  types: string[]
  /** What a person has to look at. */
  review: string[]
}

const KNOWN = ["load", "head", "headers", "entries", "dynamicParams", "blocking", "searchKeys", "serialization"]
const ERRORS = ["createError", "forbidden", "notFound", "permanentRedirect", "redirect", "unauthorized"]
const THROWS = new RegExp(`(?<![\\w$.])(?:throw(?![\\w$])|(?:${ERRORS.join("|")})\\s*\\()`)
const BROWSER =
  /(?<![\w$.])(?:(?:window|document|localStorage|sessionStorage|indexedDB|navigator|location|history)\s*(?:\.|\?\.|\[)|(?:globalThis|self|window)(?![\w$])|typeof\s+(?:document|localStorage|sessionStorage|navigator|location)(?![\w$]))/
/** Code that asks which side it runs on. */
export const SIDE =
  /import\s*\.\s*meta\s*\.\s*(?:server|client|env\s*\.\s*SSR)|process\s*\.\s*browser|typeof\s+(?:window|document|navigator|location|localStorage|sessionStorage)(?![\w$])|(?<![\w$.])in\s+(?:globalThis|window|self)(?![\w$])|(?<![\w$.])(?:globalThis\s*\.\s*)?(?:window|document|localStorage|sessionStorage|indexedDB|navigator)\s*(?:\?\.|\.|\[)|(?<![\w$])(?:isServer|isBrowser|isClient|onServer|inBrowser)(?![\w$])/

/** Why masked code cannot run in a handler, when it is code of the browser. */
export const browserReason = (code: string): string | undefined =>
  BROWSER.test(code)
    ? "it uses an API of the browser"
    : SIDE.test(code)
      ? "it does one thing on the server and another in the browser"
      : undefined

const ADDRESS = "has an address of its own: check what it answers to a caller that is not the page"
/** What to look at when code of the server became a handler. */
export const HANDLER_ADDRESS = `its body is a handler now, which ${ADDRESS}`
/** The same for code that ran in the browser after a link. */
export const HANDLER_ON_SERVER = `its body is a handler now, which runs on the server also after a link and ${ADDRESS}`

/** Whether the code takes a value of the query, or a name that holds one, as a list. */
function takesList(code: string, source: string): boolean {
  const key = `${source}\\s*\\??(?:\\.\\s*[\\w$]+|\\.?\\[[^\\]]*\\])`
  const held = [
    ...code.matchAll(
      new RegExp(
        `(?<![\\w$.])(?:const|let|var)\\s+([\\w$]+)\\s*(?::[^=;]+)?=\\s*[(\\[\\s]*${key}(?!\\s*\\??[.(])`,
        "g",
      ),
    ),
  ]
  const value = `(?<![\\w$.])(?:${[key, ...held.map((found) => found[1]!.replaceAll("$", "\\$"))].join("|")})(?![\\w$])`
  const maybe = `(?:${value}\\s*(?:\\?\\?\\s*\\[\\s*\\])?|(?<![\\w$]\\s*)[(\\[]\\s*${value}\\s*(?:\\?\\?\\s*\\[\\s*\\])?\\s*[)\\]])`
  return new RegExp(
    `Array\\s*\\.\\s*isArray\\s*\\(\\s*${value}|${maybe}\\s*(?:as\\s+[^;,)]*(?:\\[\\]|Array\\s*<)|\\??\\.\\s*(?:flat|concat)\\s*\\()|\\.\\s*concat\\s*\\([^()]*${value}`,
  ).test(code)
}
const MODULE = /^(?:@hamur\/|#hamur(?:\/|$))/

const has = (text: string, name: string): boolean =>
  new RegExp(`(?<![\\w$.])${name.replaceAll("$", "\\$")}(?![\\w$])`).test(text)

/** The statements that `spans` reach, through one another. */
function reached({ masked, statements }: LoadFile, spans: Span[]): Statement[] {
  const found = new Set<Statement>()
  let text = spans.map(({ start, end }) => masked.slice(start, end)).join("\n")
  for (;;) {
    const more = statements.filter(
      (entry) =>
        entry.kind !== "import" &&
        entry.name !== undefined &&
        !KNOWN.includes(entry.name) &&
        !found.has(entry) &&
        has(text, entry.name),
    )
    if (!more.length) return statements.filter((entry) => found.has(entry))
    for (const entry of more) {
      found.add(entry)
      text += `\n${masked.slice(entry.start, entry.end)}`
    }
  }
}

const textOf = (file: LoadFile, spans: Span[]): string =>
  [...spans, ...reached(file, spans)].map(({ start, end }) => file.masked.slice(start, end)).join("\n")

const named = (file: LoadFile, name: string): Statement | undefined =>
  file.statements.find((entry) => entry.exported && entry.name === name)

export function kindOf(files: AppFiles, file: LoadFile): LoadKind {
  const { load, masked } = file
  if (!load) return "entries"
  const text = textOf(file, [load.params, load.body])
  const used = file.imports.flatMap(({ specifier, bindings, typeOnly }) =>
    typeOnly
      ? []
      : bindings
          .filter((binding) => !binding.typeOnly && has(text, binding.local))
          .map(({ imported, local }) => ({ specifier, imported, local })),
  )
  if (used.some(({ specifier, imported }) => MODULE.test(specifier) || imported === "$graphql")) return "module"
  if (
    /(?<![\w$])fetch(?![\w$])/.test(masked.slice(load.params.start, load.params.end)) ||
    /\.\s*fetch\s*[<(]/.test(text)
  )
    return "fetch"
  const handlers = used.filter(({ specifier }) => isDoor(files, file.path, specifier))
  if (handlers.length) {
    const direct = directOf(file)
    return direct && handlers.some(({ local }) => local === direct.fn) && handlers.length === 1
      ? direct.key === undefined
        ? "handler"
        : "wrapped"
      : "logic"
  }
  if (used.some(({ specifier }) => specifier !== "hamur/app")) return "app"
  if (THROWS.test(text)) return "throws"
  if (/(?<![\w$.])(?:await|Promise|setTimeout|useDraftMode)(?![\w$])/.test(text)) return "local"
  return named(file, "entries") ? "entries" : "constants"
}

interface Direct {
  fn: string
  args: Span
  key?: string
  lazy: boolean
}

const withoutAwait = (masked: string, span: Span): Span & { awaited: boolean } => {
  const inner = peeled(masked, span)
  const found = /^await(?![\w$])\s*/.exec(masked.slice(inner.start, inner.end))
  return found
    ? { ...peeled(masked, { start: inner.start + found[0].length, end: inner.end }), awaited: true }
    : { ...inner, awaited: false }
}

/** The one call a load returns, by itself or as the one key of an object. */
export function directOf({ masked, load }: LoadFile): Direct | undefined {
  const body = load!.body
  let value = peeled(masked, body)
  if (load!.block) {
    const returns = returnsOf(masked, body)
    const only = returns[0]
    if (
      returns.length !== 1 ||
      masked.slice(body.start + 1, only!.start).trim() ||
      !/^[\s;]*$/.test(masked.slice(only!.end, body.end - 1))
    )
      return undefined
    value = peeled(masked, only!.value)
  }
  let key: string | undefined
  let inner = withoutAwait(masked, value)
  if (masked[inner.start] === "{") {
    const list = members(masked, inner.start, inner.end - 1)
    const found = list.length === 1 ? /^\s*([\w$]+)\s*:\s*/.exec(masked.slice(list[0]!.start, list[0]!.end)) : null
    if (!found) return undefined
    key = found[1]!
    inner = withoutAwait(masked, { start: list[0]!.start + found[0].length, end: list[0]!.end })
  }
  const call = /^([\w$]+)\s*\(/.exec(masked.slice(inner.start, inner.end))
  if (
    !call ||
    operandEnd(masked, inner.start) !== inner.end ||
    masked.slice(inner.start, inner.end).split(")").length < 2
  )
    return undefined
  const open = inner.start + call[0].length - 1
  let depth = 0
  for (let at = open; at < inner.end; at++) {
    if ("([{".includes(masked[at]!)) depth++
    else if (")]}".includes(masked[at]!) && --depth === 0) {
      if (at !== inner.end - 1) return undefined
      break
    }
  }
  return {
    fn: call[1]!,
    args: { start: open + 1, end: inner.end - 1 },
    ...(key === undefined ? {} : { key }),
    lazy: key !== undefined && !inner.awaited,
  }
}

const bare = (name: string): string => name.replace(/^\.\.\.|\?$/g, "")
const source = (helper: "param" | "searchParam", name: string): string => `${helper}(${QUOTE}${name}${QUOTE})`
const keyText = (name: string): string => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : `${QUOTE}${name}${QUOTE}`)

/** The input of a direct call as a read writes it; `undefined` when a part of it is no literal and no value of the URL. */
function inputOf(file: LoadFile, span: Span, params: string[] | undefined): string | undefined {
  const { masked } = file
  let at = peeled(masked, span)
  const cast = wordAt(masked, at, "as")
  if (cast !== -1) at = peeled(masked, { start: at.start, end: cast })
  const text = masked.slice(at.start, at.end)
  const raw = file.source.slice(at.start, at.end)
  if (/^(?:-?\d[\d_.]*|true|false|null|undefined)$/.test(text)) return raw
  if (/^(["'])[^"']*\1$/.test(text))
    return raw.includes("\\") || raw.slice(1, -1).includes('"') ? raw : `${QUOTE}${raw.slice(1, -1)}${QUOTE}`
  const spelled = (name: string) => params?.find((param) => bare(param) === name)
  const member = /^(String\s*\(\s*)?(params|query|search)\s*\.\s*([\w$]+)\s*(!|\)|\?\?\s*\[\s*\])?$/.exec(text)
  if (member) {
    const [, string, of, name, end] = member
    if ((string === undefined) !== (end !== ")")) return undefined
    if (of !== "params") return string || end ? undefined : source("searchParam", name!)
    const found = spelled(name!)
    if (!found || (string && /^\.\.\.|\?$/.test(found)) || (end?.startsWith("?") && !found.startsWith("...")))
      return undefined
    return source("param", found)
  }
  if (text === "params" && params)
    return `{ ${params.map((name) => `${keyText(bare(name))}: ${source("param", name)}`).join(", ")} }`.replace(
      "{  }",
      "{}",
    )
  const list = text[0] === "[" || text[0] === "{" ? members(masked, at.start, at.end - 1) : undefined
  if (!list || !"]}".includes(text.at(-1)!)) return undefined
  const parts: string[] = []
  for (const part of list) {
    const item = masked.slice(part.start, part.end)
    if (!item.trim()) continue
    if (text[0] === "[") {
      const value = inputOf(file, part, params)
      if (value === undefined) return undefined
      parts.push(value)
      continue
    }
    const key = /^\s*([\w$]+)\s*(:|$)/.exec(item)
    if (!key) return undefined
    const value = inputOf(file, key[2] ? { start: part.start + key[0].length, end: part.end } : part, params)
    if (value === undefined) return undefined
    parts.push(`${key[1]}: ${value}`)
  }
  if (text[0] === "[") return `[${parts.join(", ")}]`
  return parts.length ? `{ ${parts.join(", ")} }` : "{}"
}

/** `getPost` gives `post`. */
export const readName = (fn: string): string => {
  const rest = /^(?:get|list|load|fetch|find|read)([A-Z][\w$]*)$/.exec(fn)?.[1]
  return rest ? rest[0]!.toLowerCase() + rest.slice(1) : fn
}

const camel = (pascal: string): string =>
  /^\d/.test(pascal) ? `data${pascal}` : pascal[0]!.toLowerCase() + pascal.slice(1)

interface HandlerText {
  name: string
  /** `undefined` for the handler of `entries`, which has no address. */
  usage?: Usage
  async: boolean
  returns: string
  body: string
  /** The code the handler came from, with the comment before it. */
  spans: Span[]
  comment: string
}

/** Two more spaces before each line after the first; a template that spans lines keeps its text. */
const indented = (text: string): string => {
  const masked = mask(text, { jsx: false })
  return /`[^`]*\n[^`]*`/.test(masked) ? text : text.replace(/\n(?=[^\r\n])/g, "\n  ")
}

const commentOf = (file: LoadFile, { lead, start }: Statement): string => {
  const text = file.source.slice(lead, start).trim()
  return /^(?:\/\/|\/\*)/.test(text) ? `${text}\n` : ""
}

function handlerText(entry: HandlerText, params: string[]): string {
  const { usage } = entry
  const std = (name: string) =>
    name.startsWith("...")
      ? "std.array(std.string())"
      : name.endsWith("?")
        ? "std.optional(std.string())"
        : "std.string()"
  const fields = usage ? params.filter((name) => usage.all || usage.params.has(bare(name))) : []
  const ofParams = fields.length
    ? `std.object({ ${fields.map((name) => `${keyText(bare(name))}: ${std(name)}`).join(", ")} })`
    : ""
  const query = [...(usage?.query ?? [])]
  const ofQuery = query.length
    ? `std.object({ ${query.map((name) => `${keyText(name)}: std.optional(std.string())`).join(", ")} })`
    : ""
  const both = ofParams && ofQuery
  const context = [...(usage?.event ? ["event"] : []), ...(usage?.signal ? ["signal"] : [])]
  const first = both
    ? `{ params, ${usage!.source} }`
    : ofParams
      ? "params"
      : ofQuery
        ? usage!.source!
        : context.length
          ? "_"
          : ""
  const args = [first, ...(context.length ? [`{ ${context.join(", ")} }`] : [])].filter(Boolean).join(", ")
  const input = both ? `std.object({ params: ${ofParams}, ${usage!.source}: ${ofQuery} })` : ofParams || ofQuery
  return [
    `${entry.comment}export const ${entry.name} = defineHandler({`,
    ...(usage ? [`  method: ${QUOTE}GET${QUOTE},`] : []),
    ...(input ? [`  input: ${input},`] : []),
    `  handler: ${entry.async ? "async " : ""}(${args})${entry.returns} => ${indented(entry.body)},`,
    "})",
  ].join("\n")
}

/** What a read of the handler passes. */
function readInput(usage: Usage, params: string[]): string | undefined {
  const fields = params.filter((name) => usage.all || usage.params.has(bare(name)))
  const ofParams = fields.length
    ? `{ ${fields.map((name) => `${keyText(bare(name))}: ${source("param", name)}`).join(", ")} }`
    : ""
  const query = [...usage.query]
  const ofQuery = query.length
    ? `{ ${query.map((name) => `${keyText(name)}: ${source("searchParam", name)}`).join(", ")} }`
    : ""
  return ofParams && ofQuery ? `{ params: ${ofParams}, ${usage.source}: ${ofQuery} }` : ofParams || ofQuery || undefined
}

const relativeTo = (from: string, target: string): string => {
  const found = posix.relative(posix.dirname(from), target)
  return found.startsWith(".") ? found : `./${found}`
}

/** What a server file may take from `hamur/server`. */
const HELPERS = ["defineHandler", "std", "useDraftMode"]

/** The imports of the server file: those of the load file its code uses, from where it stands now. */
function serverImports(file: LoadFile, place: LoadPlace, body: string): string[] {
  const { quote, semicolon } = styleOf(file.source)
  const helpers = HELPERS.filter((name) => new RegExp(`(?<![\\w$.])${name}\\s*[.(]`).test(body))
  const lines = [`import { ${helpers.join(", ")} } from ${quote}hamur/server${quote}${semicolon}`]
  const line = (
    statement: Pick<ImportStatement, "typeOnly">,
    specifier: string,
    bindings: ImportStatement["bindings"],
  ) => {
    const clause = clauseText(
      bindings.find(({ kind }) => kind === "default")?.text,
      bindings.find(({ kind }) => kind === "namespace")?.text,
      bindings.filter(({ kind }) => kind === "named").map(({ text }) => text),
    )
    lines.push(`import ${statement.typeOnly ? "type " : ""}${clause} from ${quote}${specifier}${quote}${semicolon}`)
  }
  const fromDoor = new Map<string, ImportStatement["bindings"]>()
  for (const statement of file.imports) {
    const { specifier } = statement
    const bindings = statement.bindings.filter(({ local }) => has(body, local))
    if (!bindings.length) continue
    if (/\/\+types\//.test(specifier))
      throw new LeftError("it writes a type of ./+types/ in its code; name the type", statement.start)
    if (isDoor(place.files, file.path, specifier)) {
      for (const binding of bindings) {
        const handler = binding.kind === "named" ? place.door.get(binding.imported) : undefined
        if (!handler) throw new LeftError(`${binding.imported} is no handler of the door`, statement.start)
        const text = handler.exported === binding.local ? binding.local : `${handler.exported} as ${binding.local}`
        const entry = { ...binding, text: `${binding.typeOnly ? "type " : ""}${text}` }
        fromDoor.set(handler.file, [...(fromDoor.get(handler.file) ?? []), entry])
      }
      continue
    }
    if (specifier === "hamur/app") {
      const other = bindings.find(
        ({ imported, typeOnly }) => !typeOnly && !statement.typeOnly && !ERRORS.includes(imported),
      )
      if (other)
        throw new LeftError(`it uses ${other.imported} of hamur/app, which is not for a handler`, statement.start)
    }
    line(
      statement,
      specifier.startsWith(".") ? relativeTo(place.target, posix.join(posix.dirname(file.path), specifier)) : specifier,
      bindings,
    )
  }
  for (const [path, bindings] of fromDoor) line({ typeOnly: false }, relativeTo(place.target, path), bindings)
  return lines
}

/** The literal of a list with no name, no call and no spread in it. */
const isLiteral = (masked: string): boolean =>
  masked.startsWith("[") &&
  !/[A-Za-z_$(`]|\.\.\./.test(masked.replace(/[\w$]+\s*:/g, "").replace(/\b(?:true|false|null)\b/g, ""))

/** What becomes of a load file: the reads of the page, and the server file its code moves to. Throws a `LeftError` when a part of it has no new place. */
export function planLoad(file: LoadFile, place: LoadPlace): LoadPlan {
  const { files } = place
  const { masked, load } = file
  const kind = kindOf(files, file)
  const handlers: HandlerText[] = []
  const plan: LoadPlan = { reads: [], shape: { kind: "same" }, types: [], review: [] }

  for (const { clause, specifier, start } of file.imports)
    if (!clause) throw new LeftError(`it imports ${specifier} for its side effects`, start)
  const attributed = /(?<![\w$.])import[^;"'`]*(["'])[^"']*\1\s*with\s*\{/.exec(masked)
  if (attributed) throw new LeftError("it imports with attributes; write that import by hand", attributed.index)
  for (const entry of file.statements) {
    if (
      entry.many ||
      (entry.name === undefined &&
        /^(?:export\s+)?(?:const|let|var)(?![\w$])/.test(masked.slice(entry.start, entry.end)))
    )
      throw new LeftError("it declares several names in one statement; give each a statement of its own", entry.start)
    if (entry.kind === "other" && entry.name === undefined)
      throw new LeftError(
        entry.exported ? "it exports in a form this fix does not read" : "it runs code when it is imported",
        entry.start,
      )
    if (entry.exported && entry.kind !== "type" && !KNOWN.includes(entry.name!))
      throw new LeftError(`it exports ${entry.name}; move that to a file of its own`, entry.start)
  }
  const refuse = (name: string, reason: string) => {
    const found = named(file, name)
    if (found) throw new LeftError(reason, found.start)
  }
  refuse("head", "it has a head; write useHead in the page with the data of the read")
  refuse("headers", "it has headers; call useResponseHeader in the page")
  refuse(
    "blocking",
    "blocking = false lets the page show before its data; write the read with { lazy: true } and its fallback",
  )
  if (load && kind === "module")
    throw new LeftError(
      "it calls the API of a module; write a function in a file of app/ and read that",
      named(file, "load")!.start,
    )
  if (kind === "constants")
    throw new LeftError(
      "it returns constants or values of the URL; write them in the component",
      named(file, "load")!.start,
    )

  const valueOf = (entry: Statement): string => {
    const found = /=\s*/.exec(masked.slice(entry.start, entry.end))
    if (!found) return ""
    const from = {
      start: entry.start + found.index + found[0].length,
      end: entry.end - (masked[entry.end - 1] === ";" ? 1 : 0),
    }
    const cut = [wordAt(masked, from, "satisfies"), wordAt(masked, from, "as")].filter((at) => at !== -1)
    const span = peeled(masked, { start: from.start, end: Math.min(from.end, ...cut) })
    return file.source.slice(span.start, span.end)
  }

  const gone = new Set(
    file.imports.flatMap(({ specifier, bindings }) =>
      bindings
        .filter(
          ({ imported }) =>
            /\/\+types\//.test(specifier) || (specifier === "hamur/app" && /^(?:Load|Entries)/.test(imported)),
        )
        .map(({ local }) => local),
    ),
  )
  const returnsText = (returns: Span | undefined): string => {
    const text = returns ? file.source.slice(returns.start, returns.end) : ""
    return [...gone].some((name) => has(text, name)) ? "" : text
  }

  const listed = named(file, "entries")
  if (listed) {
    const own = functionOf(masked, listed)
    const at = own && !own.block ? peeled(masked, own.body) : undefined
    const list = own ? (at ? file.source.slice(at.start, at.end) : "") : valueOf(listed)
    if (own && trimmed(masked, own.params).end > trimmed(masked, own.params).start)
      throw new LeftError(
        "its entries take the entries of the page above; write a handler that lists them",
        listed.start,
      )
    if (isLiteral(mask(list, { jsx: false }))) plan.entries = { list }
    else if (!own) throw new LeftError("its entries are neither a literal list nor a function", listed.start)
    else {
      checkPascal(place, listed.start)
      const name = `list${place.pascal}Params`
      plan.entries = { fn: name }
      handlers.push({
        name,
        async: own.async,
        returns: returnsText(own.returns),
        body: file.source.slice(own.body.start, own.body.end),
        spans: [own.body],
        comment: commentOf(file, listed),
      })
    }
    plan.review.push("entries: compare the list of the page with what the build wrote before")
  }
  const dynamic = named(file, "dynamicParams")
  if (dynamic) {
    const value = valueOf(dynamic)
    if (value !== "true" && value !== "false") throw new LeftError("its dynamicParams is no literal", dynamic.start)
    plan.dynamicParams = value
  }
  if (named(file, "serialization")) plan.review.push("serialization has no place in a read and is gone")

  const queryKeys = new Set<string>()
  if (load) {
    const context = contextOf(file)
    const usage = usageOf(file, context, [load.body])
    for (const name of usage.query) queryKeys.add(name)
    checkUsage(usage, file, place)
    const used = textOf(file, [load.body])
    const browser = browserReason(used)
    if (browser) throw new LeftError(browser, named(file, "load")!.start)
    const headers = new Set<string>()
    for (const { specifier, bindings, start } of file.imports)
      if (isDoor(files, file.path, specifier))
        for (const { imported, local, typeOnly } of bindings) {
          if (typeOnly || !has(used, local)) continue
          const handler = place.door.get(imported)
          if (!handler) throw new LeftError(`the door does not export ${imported}`, start)
          if (handler.problem) throw new LeftError(`${imported} ${handler.problem}`, start)
          for (const [path, { names, unread }] of answerHeaders(files, handler.file)) {
            if (names.length)
              headers.add(`${path} sets ${names.join(", ")}, which the load gave to the document and a read does not`)
            if (unread)
              headers.add(
                `${path} may set headers this fix cannot read; what a read says of its own answer, as cache-control and etag, is not given to the document`,
              )
          }
        }
    plan.review.push(...headers)
    const direct = kind === "handler" || kind === "wrapped" ? directOf(file) : undefined
    const argument = direct && trimmed(masked, direct.args)
    const input = argument && argument.end > argument.start ? inputOf(file, argument, place.params) : undefined
    const to = redirectOf(file)
    if (direct && (input !== undefined || argument!.end === argument!.start)) {
      const binding = file.imports.flatMap(({ bindings }) => bindings).find(({ local }) => local === direct.fn)!
      const name = direct.key ?? readName(binding.imported)
      plan.reads.push({
        name,
        fn: binding.imported,
        ...(input === undefined ? {} : { input }),
        ...(direct.lazy ? { lazy: true } : {}),
      })
      plan.shape = direct.key === undefined ? { kind: "one", key: name } : { kind: "same" }
      if (direct.lazy) plan.review.push(`${name} is a lazy read: its error no longer sets the status of the page`)
    } else if (to && !place.noRedirect) {
      plan.redirect = `redirect: { to: ${to.to}, status: ${to.status} }`
      plan.review.push(
        "the redirect is meta.redirect now, which answers before the middleware of the page, and a link to the page loads a document",
      )
    } else {
      if (place.noHandler) throw new LeftError(place.noHandler, named(file, "load")!.start)
      checkPascal(place, named(file, "load")!.start)
      if (usage.query.size && takesList(used, usage.source!))
        throw new LeftError(
          "it takes a repeated query key as a list, which no std input holds beside a string; type the input of its handler by hand",
          named(file, "load")!.start,
        )
      splitLoad(file, place, context, returnsText(load.returns), handlers, plan)
      plan.review.push(
        HANDLER_ON_SERVER,
        ...(place.guards ? [`${place.guards} for that address`] : []),
        ...(usage.query.size
          ? [`a repeated query key (${[...usage.query].join(", ")}) was a list and is a 400 now`]
          : []),
      )
    }
  }

  const keys = named(file, "searchKeys")
  if (keys) {
    const value = valueOf(keys)
    if (!isLiteral(mask(value, { jsx: false }))) throw new LeftError("its searchKeys are no literal list", keys.start)
    const names = [...value.matchAll(/(["'])([^"']*)\1/g)].map((found) => found[2]!)
    const hidden = [...queryKeys].find((name) => !names.includes(name))
    if (hidden !== undefined)
      throw new LeftError(`it reads the query key ${hidden}, which its searchKeys keep from it`, keys.start)
    const unread = names.find((name) => !queryKeys.has(name))
    if (listed && unread !== undefined)
      throw new LeftError(`its entries may list the query key ${unread}, which it does not read`, keys.start)
    if (load && unread !== undefined)
      plan.review.push(`a change of the query key ${unread}, which it does not read, loads nothing now`)
  }
  const moved = new Set<Statement>()
  if (handlers.length) plan.server = serverText(file, place, handlers, plan, moved)
  else if (file.statements.some((entry) => entry.kind === "type" && entry.exported))
    throw new LeftError("it exports types and no code of it moves; move the types to a file of their own")
  plan.review.push(...goneOf(file, place, plan, moved))
  return plan
}

function checkPascal({ pascal }: LoadPlace, at: number): void {
  if (!/^[A-Za-z0-9]/.test(pascal))
    throw new LeftError(
      "the path of the page has no Latin letter or digit to name its handler by; write it by hand",
      at,
    )
}

/** What of the file has no place in what is written, a line each. Throws a `LeftError` for code that did something when the file was imported. */
function goneOf(file: LoadFile, place: LoadPlace, plan: LoadPlan, moved: ReadonlySet<Statement>): string[] {
  const { masked } = file
  const gone: string[] = []
  for (const entry of file.statements) {
    if (entry.kind === "import" || moved.has(entry) || (entry.exported && KNOWN.includes(entry.name!))) continue
    let code = masked.slice(entry.start, entry.end)
    if (entry.kind === "value") {
      for (const { start, end } of nestedFunctions(masked, entry).reverse())
        code = code.slice(0, start - entry.start) + code.slice(end - entry.start)
      if (/[(`]|\+\+|--|(?<![\w$.])(?:await|new|delete)(?![\w$])/.test(code.replace(/\([^()]*\)\s*(?::[^=]+)?=>/g, "")))
        throw new LeftError(
          `its ${entry.name} runs code when it is imported and nothing uses it; remove it`,
          entry.start,
        )
    } else if (entry.kind === "other" && /(?<![\w$.])static(?![\w$])/.test(code))
      throw new LeftError(`its ${entry.name} runs code when it is imported and nothing uses it; remove it`, entry.start)
    gone.push(`its ${entry.name}, which nothing used, is gone`)
  }
  const written = plan.server ? mask(plan.server.text, { jsx: false }) : ""
  for (const { specifier, bindings, typeOnly } of file.imports) {
    if (
      typeOnly ||
      specifier === "hamur/app" ||
      specifier === "hamur/server" ||
      isDoor(place.files, file.path, specifier)
    )
      continue
    const values = bindings.filter((binding) => !binding.typeOnly)
    if (values.length && !values.some(({ local }) => has(written, local)))
      gone.push(`its import of ${specifier}, which nothing used, is gone`)
  }
  return gone
}

function checkUsage(usage: Usage, { load }: LoadFile, { params, noParams, noQuery }: LoadPlace): void {
  const at = load!.body.start
  if (usage.all || usage.params.size) {
    if (!params) throw new LeftError("a layout has the params of every page below it; read them in the page", at)
    if (noParams) throw new LeftError(noParams, at)
    const other = [...usage.params].find((name) => !params.some((param) => bare(param) === name))
    if (other !== undefined) throw new LeftError(`the path of the page has no param ${other}`, at)
  }
  if (usage.query.size && noQuery) throw new LeftError(noQuery, at)
}

/** The target of a load that does nothing but redirect. */
function redirectOf({ masked, source, load, imports }: LoadFile): { to: string; status: string } | undefined {
  if (
    !imports.some(
      ({ specifier, bindings }) =>
        specifier === "hamur/app" &&
        bindings.some(({ imported, local }) => imported === "redirect" && local === "redirect"),
    )
  )
    return undefined
  let span = peeled(masked, load!.body)
  if (load!.block) span = trimmed(masked, { start: load!.body.start + 1, end: load!.body.end - 1 })
  const text = masked.slice(span.start, span.end)
  const found = /^(?:(?:throw|return)\s+)?redirect\s*\(\s*(["'])[^"']*\1\s*(?:,\s*(30[12378])\s*)?\)\s*;?$/.exec(text)
  if (!found) return undefined
  const from = span.start + text.indexOf(found[1]!)
  const to = source.slice(from, masked.indexOf(found[1]!, from + 1) + 1)
  return /^.\/(?!\/)[^:*]*$/.test(to)
    ? { to: `${QUOTE}${to.slice(1, -1)}${QUOTE}`, status: found[2] ?? "302" }
    : undefined
}

/** Whether the masked value may go: it calls nothing, writes nothing and reads no member of a value that may be missing. */
const isInert = (code: string): boolean =>
  !/[.`]|[\w$)\]>]\s*\(|[\w$)\]}]\s*\[|(?<![=!<>])=(?!=)|\+\+|--|(?<![\w$])(?:new|await|delete|in|instanceof|class|function|yield)(?![\w$])/.test(
    code
      .replace(/(?<![\w$.])(?:params|query|search)\s*\.\s*[\w$]+/g, "0")
      .replace(/(?<![\w$.])(?:String|Number|Boolean)\s*(?=\()/g, ""),
  )

/** What goes of a declaration nothing reads: all of it, or its name when it holds a call, which may still throw; `undefined` when neither is sure to change nothing. */
function unusedPart({ masked, source }: LoadFile, statement: Statement): Span | undefined {
  const value = statement.many ? undefined : initialOf(masked, statement)
  if (!value) return undefined
  const { start, end } = trimmed(masked, {
    start: value.start,
    end: value.end - (masked[value.end - 1] === ";" ? 1 : 0),
  })
  const code = masked.slice(start, end)
  if (functionOf(masked, statement) || isInert(code)) {
    const from = statement.start - /[ \t]*$/.exec(source.slice(0, statement.start))![0].length
    const rest = /^[ \t]*\r?\n/.exec(source.slice(statement.end))
    return rest && source[from - 1] === "\n" ? { start: from, end: statement.end + rest[0].length } : statement
  }
  const awaited = /^await\s+/.exec(code)
  if (!awaited && !/^(?!(?:async|class|function|new)(?![\w$]))[A-Za-z_$][^]*\)$/.test(code)) return undefined
  return operandEnd(masked, start + (awaited?.[0].length ?? 0)) === end
    ? { start: statement.start, end: start }
    : undefined
}

/** What runs before the promise, for a handler that reads `uses`, without the declarations neither reads. */
function preludeOf(file: LoadFile, prelude: Span, uses: Span[]): { text: string; spans: Span[] } {
  const { masked, source } = file
  const parts = statementsOf(masked.slice(prelude.start, prelude.end)).flatMap((entry) => {
    const statement = { ...entry, start: prelude.start + entry.start, end: prelude.start + entry.end }
    const cut = statement.name === undefined ? undefined : unusedPart(file, statement)
    return cut ? [{ name: statement.name!, cut }] : []
  })
  const gone = new Set<Span>()
  const spans = (cuts: Span[]): Span[] => {
    const sorted = [...cuts].sort((a, b) => a.start - b.start)
    return [prelude.start, ...sorted.map(({ end }) => end)]
      .map((start, index) => ({ start, end: sorted[index]?.start ?? prelude.end }))
      .filter(({ start, end }) => end > start)
  }
  for (let before = -1; before !== gone.size;) {
    before = gone.size
    for (const { name, cut } of parts)
      if (
        !gone.has(cut) &&
        ![...spans([...gone, cut]), ...uses].some(({ start, end }) => usesOf(masked.slice(start, end), name).length)
      )
        gone.add(cut)
  }
  const kept = spans([...gone])
  return { text: kept.map(({ start, end }) => source.slice(start, end)).join(""), spans: kept }
}

const CALL = /\(|(?<![\w$.])await(?![\w$])/

// what a local holds is looked at where the load returns it
const LOCAL = /(?<![\w$.])(?:const|let|var)\s+(?:[\w$]+|[{[][^=;]*[}\]])\s*(?::[^=;]+)?=\s*$/

/** The body of the load as a handler, and each promise it returns without an `await` as a handler of its own, with what ran before the promise. */
function splitLoad(
  file: LoadFile,
  place: LoadPlace,
  context: ReadonlySet<string>,
  returns: string,
  handlers: HandlerText[],
  plan: LoadPlan,
): void {
  const { masked, source: text, load } = file
  const params = place.params ?? []
  const body = load!.body
  const name = `load${place.pascal}`
  const key = camel(place.pascal)
  const results = resultsOf(file).map((span) => peeled(masked, span))
  const calls = pendingOf(
    place.files,
    file,
    load!.block ? { start: body.start + 1, end: body.end - 1 } : body,
    body,
  ).filter(({ unsure, start }) => !unsure || !LOCAL.test(masked.slice(body.start, start)))
  const doubt =
    calls.find(({ unsure }) => unsure)?.start ??
    results
      .map((span) =>
        unknownIn(
          place.files,
          file,
          span,
          body,
          calls.filter(({ unsure }) => !unsure),
        ),
      )
      .find((at) => at !== undefined)
  if (doubt !== undefined) {
    const words = text
      .slice(doubt, operandEnd(masked, doubt))
      .replace(/(?<=[\w$)\]>])\([\s\S]*$/, "()")
      .split("\n")[0]!
      .trim()
    throw new LeftError(
      `the code does not say whether ${words.slice(0, 60)} gives a promise; await it, or type what it returns`,
      doubt,
    )
  }
  const pending = calls.filter((entry) => !results.some(({ start, end }) => start === entry.start && end <= entry.end))
  const comment = commentOf(file, named(file, "load")!)
  const make = (
    entry: Omit<HandlerText, "usage" | "comment" | "returns">,
    lazy: boolean,
    readKey: string,
    given = "",
  ) => {
    const usage = usageOf(file, context, entry.spans)
    handlers.push({ ...entry, usage, returns: given, comment: lazy ? "" : comment })
    const input = readInput(usage, params)
    plan.reads.push({
      name: readKey,
      fn: entry.name,
      ...(input === undefined ? {} : { input }),
      ...(lazy ? { lazy: true } : {}),
    })
  }
  if (!pending.length) {
    make({ name, async: load!.async, body: text.slice(body.start, body.end), spans: [body] }, false, key, returns)
    plan.shape = { kind: "one", key }
    return
  }
  const [only] = results
  const loose = () =>
    new LeftError(
      "it leaves a promise unawaited outside the one object it returns; write a handler for each",
      pending[0]!.start,
    )
  if (results.length !== 1 || masked[only!.start] !== "{" || operandClose(masked, only!.start) !== only!.end - 1)
    throw loose()
  const props = members(masked, only!.start, only!.end - 1).flatMap((part) => {
    const at = trimmed(masked, part)
    if (at.start === at.end) return []
    const prop = /^([\w$]+)\s*(?::\s*|$)/.exec(masked.slice(at.start, at.end))
    if (!prop) throw loose()
    const value = peeled(masked, {
      start: prop[0].endsWith(prop[1]!) ? at.start : at.start + prop[0].length,
      end: at.end,
    })
    return [{ ...at, prop: prop[1]!, value }]
  })
  const lazy = props.filter(({ value }) => pending.some(({ start }) => start === value.start))
  if (lazy.length !== pending.length) throw loose()
  const held = props.filter((entry) => !lazy.includes(entry))
  const block = load!.block ? returnsOf(masked, body)[0]! : undefined
  if (block && !/^[\s;]*$/.test(masked.slice(block.end, body.end - 1))) throw loose()
  const prelude = block ? { start: body.start + 1, end: block.start } : undefined
  const before = prelude && masked.slice(prelude.start, prelude.end).trim() ? prelude : undefined
  if (lazy.some(({ prop }) => prop === key))
    throw new LeftError(`its promise ${key} has the name of the read of its other data`, body.start)
  const ranBefore = (uses: Span[]) => {
    const found = before && preludeOf(file, before, uses)
    return found?.text.trim() ? found : undefined
  }
  const own = ranBefore(held)
  if (held.length || own) {
    const object = `{ ${held.map((entry) => text.slice(entry.start, entry.end)).join(", ")} }`.replace("{  }", "{}")
    make(
      {
        name,
        async: load!.async,
        body: own ? `{${own.text}return ${object}\n}` : `(${object})`,
        spans: [...(own?.spans ?? []), ...held],
      },
      false,
      key,
    )
  }
  const guards = held.filter(({ value }) => CALL.test(masked.slice(value.start, value.end)))
  let runsAgain = guards.length > 0
  for (const { prop, value } of lazy) {
    const first = ranBefore([...guards.map((guard) => guard.value), value])
    runsAgain ||= first !== undefined
    const lines = guards
      .map(({ value: guard }) => {
        const code = text.slice(guard.start, guard.end).replace(/^await\s+/, "")
        const open = /^[\w$.]+\(/.exec(code)?.[0].length
        const call = open !== undefined && closing(mask(code, { jsx: false }), open - 1) === code.length - 1
        return `await ${call ? code : `(${code})`}\n  `
      })
      .join("")
    const given = text.slice(value.start, value.end)
    make(
      {
        name: `${name}${prop[0]!.toUpperCase()}${prop.slice(1)}`,
        async: guards.length > 0 || (first?.spans ?? []).some((span) => awaitsOf(masked, span).length > 0),
        body: first || guards.length ? `{${first?.text ?? "\n  "}${lines}return ${given}\n}` : given,
        spans: [...(first?.spans ?? []), ...guards, value],
      },
      true,
      prop,
    )
  }
  plan.shape = held.length || own ? { kind: "split", key, lazy: lazy.map(({ prop }) => prop) } : { kind: "same" }
  plan.review.push(
    `${lazy.map(({ prop }) => prop).join(" and ")} is a lazy read${runsAgain ? ", and what ran before the promise runs in its handler too" : ""}`,
  )
}

function operandClose(masked: string, open: number): number {
  let depth = 0
  for (let at = open; at < masked.length; at++) {
    if ("([{".includes(masked[at]!)) depth++
    else if (")]}".includes(masked[at]!) && --depth === 0) return at
  }
  return -1
}

function serverText(
  file: LoadFile,
  place: LoadPlace,
  handlers: HandlerText[],
  plan: LoadPlan,
  moved: Set<Statement>,
): { text: string; names: string[] } {
  const { source: text, statements } = file
  const { quote, semicolon } = styleOf(text)
  const params = place.params ?? []
  const exportedTypes = statements.filter((entry) => entry.kind === "type" && entry.exported)
  const spans = [
    ...handlers.flatMap((entry) => entry.spans),
    ...exportedTypes,
    ...(file.load?.returns ? [file.load.returns] : []),
  ]
  const kept = new Set([...reached(file, spans), ...exportedTypes])
  for (const entry of kept) moved.add(entry)
  plan.types = exportedTypes.map(({ name }) => name!)
  const own = statements
    .filter((entry) => kept.has(entry))
    .map((entry) => `${commentOf(file, entry)}${text.slice(entry.start, entry.end)}`)
  const written = handlers.map((entry) => handlerText(entry, params).replaceAll(QUOTE, quote) + semicolon)
  const body = [...own, ...written].join("\n\n")
  const masked = mask(body, { jsx: false })
  for (const name of HELPERS)
    if (
      statements.some((entry) => entry.name === name) ||
      file.imports.some(({ bindings }) => bindings.some(({ local }) => local === name))
    )
      throw new LeftError(`it has a ${name} of its own; rename it`)
  const names = handlers.map(({ name }) => name)
  const clash = names.find(
    (name) =>
      identifiers(mask(own.join("\n"), { jsx: false })).has(name) ||
      file.imports.some(({ bindings }) => bindings.some(({ local }) => local === name && has(masked, name))),
  )
  if (clash) throw new LeftError(`${clash}, the name of its handler, is taken in the file; rename it`)
  const imports = serverImports(file, place, masked)
  const result = `${imports.join("\n")}\n\n${body}\n`
  parseImports(result, mask(result, { jsx: false }))
  return { text: result, names }
}
