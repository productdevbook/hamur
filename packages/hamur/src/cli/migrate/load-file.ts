import {
  applyEdits,
  closing,
  mask,
  members,
  parseImports,
  type Edit,
  type ImportStatement,
} from "../../build/source-scan.ts"

const LOAD_FILE = /\.load\.(?:ts|mts|js|mjs)$/

export const isLoadFile = (path: string): boolean => LOAD_FILE.test(path)

export interface Span {
  start: number
  end: number
}

/** Why a load file stays as it is. */
export class LeftError extends Error {
  /** The offset in the load file the reason is about. */
  readonly at: number | undefined
  constructor(reason: string, at?: number) {
    super(reason)
    this.at = at
  }
}

export interface Statement extends Span {
  /** Where the comments before it start. */
  lead: number
  name?: string
  exported: boolean
  kind: "import" | "value" | "function" | "type" | "other"
  /** It declares more names than `name`. */
  many?: true
}

export interface FunctionText {
  async: boolean
  arrow: boolean
  /** Between the parentheses, or the one name of an arrow without them. */
  params: Span
  /** The return type, from its colon. */
  returns?: Span
  /** A block with its braces, or the expression with its parentheses. */
  body: Span
  block: boolean
}

export interface LoadFile {
  path: string
  source: string
  masked: string
  statements: Statement[]
  imports: ImportStatement[]
  load?: FunctionText
}

const STATEMENT =
  /^[ \t]*(?:import|export|const|let|var|function|async\s+function|interface|type|abstract\s+class|class|enum|declare)(?![\w$])/gm
const DECLARED =
  /^(export\s+)?(?:declare\s+)?(?:(const|let|var)|((?:async\s+)?function)\s*\*?|(interface|type)|(?:abstract\s+)?(?:class|enum))\s+([\w$]+)/
const CONTEXT = ["params", "query", "search", "event", "signal"]

const CONTEXT_REASONS: Record<string, string> = {
  parent: "it awaits parent(); write one handler that calls the handler of the parent's data",
  depends: "it declares keys with depends(), which router.refresh(key) reads; refresh the handler instead",
  prime: "it fills useAsyncData with prime(); read the handler in the page and drop the useAsyncData",
  context: "it reads what route middleware set in ctx.context; set it in a middleware of the handler",
  setHeaders:
    "it sets headers with setHeaders(), which a handler's answer does not give the page; call useResponseHeader in the page",
  runtimeConfig: "it reads ctx.runtimeConfig; read the config in a handler",
  draft: "it reads ctx.draft; read useDraftMode(event).enabled in a handler",
  url: "it reads ctx.url, which no input of a read holds; pass the params and the query keys it needs",
  route: "it reads ctx.route, which no input of a read holds; pass the params and the query keys it needs",
  untrack: "it calls untrack(), which a read has no use for; remove the call",
  fetch:
    "it calls ctx.fetch, which sends the visitor's cookie to a route of the app and $fetch does not; read the handler of that route",
}

export const trimmed = (text: string, { start, end }: Span): Span => {
  while (start < end && /\s/.test(text[start]!)) start++
  while (end > start && /\s/.test(text[end - 1]!)) end--
  return { start, end }
}

/** The span without the parentheses that hold all of it. */
export function peeled(masked: string, span: Span): Span {
  let found = trimmed(masked, span)
  while (masked[found.start] === "(" && closing(masked, found.start) === found.end - 1)
    found = trimmed(masked, { start: found.start + 1, end: found.end - 1 })
  return found
}

/** Where `word` stands in the span outside every bracket, the last one. */
export function wordAt(masked: string, { start, end }: Span, word: string): number {
  let depth = 0
  let found = -1
  const pattern = new RegExp(`(?<![\\w$.])${word}(?![\\w$])`, "y")
  for (let at = start; at < end; at++) {
    const char = masked[at]!
    if ("([{".includes(char)) depth++
    else if (")]}".includes(char)) depth--
    else if (depth === 0) {
      pattern.lastIndex = at
      if (pattern.test(masked)) found = at
    }
  }
  return found
}

/** `parseImports` with the names of an `import type` too, which it leaves out. */
export const importsIn = (source: string, masked: string): ImportStatement[] =>
  parseImports(source, masked).map((statement) => {
    const { clause, typeOnly } = statement
    if (!typeOnly || !clause) return statement
    const start = clause.start + /^\s*type(?![\w$])/.exec(masked.slice(clause.start, clause.end))![0].length
    const line = `import ${source.slice(start, clause.end)} from "x"`
    const bindings = parseImports(line, line).flatMap((found) => found.bindings)
    return {
      ...statement,
      clause: { start, end: clause.end },
      bindings: bindings.map((entry) => ({ ...entry, typeOnly: true })),
    }
  })

const GOES_ON =
  /(?:[=+\-*/%&|?:,.<>([{!~^]|(?<![\w$.])(?:return|await|new|typeof|void|extends|implements|keyof|in|of|instanceof|as|satisfies|const|let|var|export|default|type|from|import))\s*$/
const CONTINUES = /^\s*(?:[.?:+\-*/%&|=<>,([`]|(?:as|satisfies|in|instanceof|extends|implements|from)(?![\w$]))/

/** The offset after the expression or declaration at `start`: its semicolon, or the newline no operator goes over. */
export function valueEnd(masked: string, start: number, limit = masked.length): number {
  let depth = 0
  for (let at = start; at < limit; at++) {
    const char = masked[at]!
    if ("([{".includes(char)) depth++
    else if (")]}".includes(char) && depth-- === 0) return at
    else if (depth === 0 && char === ";") return at + 1
    else if (
      depth === 0 &&
      char === "\n" &&
      masked.slice(start, at).trim() !== "" &&
      !GOES_ON.test(masked.slice(start, at)) &&
      !CONTINUES.test(masked.slice(at, limit))
    )
      return at
  }
  return limit
}

const WITH_BODY =
  /^(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:(?:async\s+)?function|(?:abstract\s+)?class|interface|(?:const\s+)?enum)(?![\w$])/

/** The offset after the statement at `start`; one with a body ends with it. */
function statementEnd(masked: string, start: number, limit: number): number {
  if (!WITH_BODY.test(masked.slice(start, limit))) return valueEnd(masked, start, limit)
  let depth = 0
  for (let at = start; at < limit; at++) {
    const char = masked[at]!
    if (depth === 0 && char === ";") return at + 1
    if (depth === 0 && char === "{") {
      const close = closing(masked, at)
      if (close === -1) return limit
      at = close
      if (!/^\s*[{>|&[]/.test(masked.slice(close + 1, limit))) return close + 1
    } else if ("([".includes(char)) depth++
    else if (")]".includes(char)) depth--
  }
  return limit
}

/** Whether a `const` or a `let` of the span declares more than one name. */
function declaresMany(masked: string, { start, end }: Span): boolean {
  let depth = 0
  let typed = true
  for (let at = start; at < end; at++) {
    const char = masked[at]!
    if ("([{".includes(char)) depth++
    else if (")]}".includes(char)) depth--
    else if (depth > 0) continue
    else if (char === ",") return true
    else if (char === "=" && masked[at + 1] !== ">") typed = false
    else if (char === "<") {
      const close = typesEnd(masked, at)
      if (close !== -1 && (typed || masked[close] === "(")) at = close - 1
    }
  }
  return false
}

export function statementsOf(masked: string): Statement[] {
  const starts: number[] = []
  let depth = 0
  let at = 0
  for (const { index, 0: text } of masked.matchAll(STATEMENT)) {
    for (; at < index; at++) {
      if ("([{".includes(masked[at]!)) depth++
      else if (")]}".includes(masked[at]!)) depth--
    }
    if (depth === 0) starts.push(index + text.search(/\S/))
  }
  const found: Statement[] = []
  let before = 0
  /** Code between two declarations: a call, an `if`, a directive. */
  const loose = (limit: number) => {
    const rest = trimmed(masked, { start: before, end: limit })
    if (/^[\s;]*$/.test(masked.slice(rest.start, rest.end))) return
    found.push({ ...rest, lead: before, exported: false, kind: "other" })
    before = rest.end
  }
  for (const [index, start] of starts.entries()) {
    if (start < before) continue
    loose(start)
    const limit = starts[index + 1] ?? masked.length
    const { end } = trimmed(masked, { start, end: statementEnd(masked, start, limit) })
    const text = masked.slice(start, end)
    const declared = DECLARED.exec(text)
    const statement: Statement = {
      lead: before,
      start,
      end,
      exported: /^export(?![\w$])/.test(text),
      kind: /^import(?![\w$])/.test(text)
        ? "import"
        : declared?.[2]
          ? "value"
          : declared?.[3]
            ? "function"
            : declared?.[4]
              ? "type"
              : "other",
      ...(declared ? { name: declared[5]! } : {}),
      ...(declared?.[2] && declaresMany(masked, { start, end }) ? { many: true } : {}),
    }
    before = end
    found.push(statement)
  }
  loose(masked.length)
  return found
}

const ARROW_HEAD = /(?:async\s*)?(?=\()|(?:async\s+)?(?=[\w$]+\s*=>)/y

/** The function a `const` or a declaration of `span` holds, without its types; `undefined` when it is none. */
export function functionOf(masked: string, statement: Statement): FunctionText | undefined {
  const text = masked.slice(statement.start, statement.end)
  const declared = /^(?:export\s+)?(async\s+)?function\s+[\w$]+\s*(?=\()/.exec(text)
  if (declared) {
    const open = statement.start + declared[0].length
    const close = closing(masked, open)
    const brace = close === -1 ? -1 : masked.indexOf("{", close)
    const returns = brace === -1 ? undefined : trimmed(masked, { start: close + 1, end: brace })
    if (brace === -1 || closing(masked, brace) !== statement.end - 1 || /[{}]/.test(masked.slice(close, brace)))
      return undefined
    return {
      async: declared[1] !== undefined,
      arrow: false,
      params: { start: open + 1, end: close },
      ...(returns!.end > returns!.start ? { returns: returns! } : {}),
      body: { start: brace, end: statement.end },
      block: true,
    }
  }
  const constant = /^(?:export\s+)?const\s+[\w$]+\s*(?::[^=]+)?=(?!=)/.exec(text)
  if (!constant) return undefined
  const from = statement.start + constant[0].length
  const semicolon = text.endsWith(";") ? 1 : 0
  const whole = { start: from, end: statement.end - semicolon }
  const satisfies = wordAt(masked, whole, "satisfies")
  const span = peeled(masked, satisfies === -1 ? whole : { start: from, end: satisfies })
  ARROW_HEAD.lastIndex = span.start
  const head = ARROW_HEAD.exec(masked)
  if (!head) return undefined
  const at = span.start + head[0].length
  const open = masked[at] === "("
  const end = open ? closing(masked, at) + 1 : at + /^[\w$]+/.exec(masked.slice(at))![0].length
  if (end === 0) return undefined
  const params = open ? { start: at + 1, end: end - 1 } : { start: at, end }
  const arrow = arrowAfter(masked, { start: end, end: span.end })
  if (arrow === -1) return undefined
  const returns = trimmed(masked, { start: end, end: arrow })
  const body = trimmed(masked, { start: arrow + 2, end: span.end })
  const block = masked[body.start] === "{"
  if (block && closing(masked, body.start) !== body.end - 1) return undefined
  return {
    async: head[0].startsWith("async"),
    arrow: true,
    params,
    ...(returns.end > returns.start ? { returns } : {}),
    body,
    block,
  }
}

function arrowAfter(masked: string, { start, end }: Span): number {
  let depth = 0
  for (let at = start; at < end; at++) {
    if ("([{".includes(masked[at]!)) depth++
    else if (")]}".includes(masked[at]!)) depth--
    else if (depth === 0 && masked.startsWith("=>", at)) return at
  }
  return -1
}

export function parseLoadFile(path: string, source: string): LoadFile {
  const masked = mask(source, { jsx: false })
  const statements = statementsOf(masked)
  const load = statements.find(({ name, exported }) => exported && name === "load")
  const found = load && functionOf(masked, load)
  if (load && !found)
    throw new LeftError("load is not a function written in the file; write its handler by hand", load.start)
  return { path, source, masked, statements, imports: importsIn(source, masked), ...(found ? { load: found } : {}) }
}

/** What a handler reads for `ctx.draft`. */
const DRAFT = "useDraftMode(event).enabled"

/** Each `name` of the code that is no member of another value. */
export const usesOf = (code: string, name: string): RegExpExecArray[] => [
  ...code.matchAll(new RegExp(`(?<![\\w$])(?<!(?<!\\.\\.)\\.)${name.replaceAll("$", "\\$")}(?![\\w$])`, "g")),
]

/** The edits that write `value` where the body of the load reads `local`; `undefined` when the body may declare that name again. */
function readAs({ load, masked }: LoadFile, local: string, value: string): Edit[] | undefined {
  const { body } = load!
  const code = masked.slice(body.start, body.end)
  const word = `(?<![\\w$.])${local.replaceAll("$", "\\$")}(?![\\w$])`
  if (
    new RegExp(
      `(?<![\\w$.])(?:const|let|var|function|class|catch\\s*\\()(?![\\w$])[^=;]*?${word}|\\([^()]*${word}[^()]*\\)\\s*(?::[^=;]*)?=>|(?<!(?<![\\w$.])(?:if|for|while|switch|with)\\s*)\\([^()]*${word}[^()]*\\)\\s*\\{|${word}\\s*(?:=(?!=)|[-+*/%&|?^]+=(?!=)|\\+\\+|--)|(?:\\+\\+|--)\\s*${word}`,
    ).test(code)
  )
    return undefined
  return usesOf(code, local).flatMap(({ index }) => {
    const before = /[{,;]\s*$/.test(code.slice(0, index))
    const after = code.slice(index + local.length)
    if (before && /^\s*\??\s*:/.test(after)) return []
    const short = before && /^\s*[,}]/.test(after) && inBraces(code, index)
    const start = body.start + index
    return [{ start, end: start + local.length, text: short ? `${local}: ${value}` : value }]
  })
}

/** Whether `name`, once the load takes it from its context, would stand for another value the load reads. */
function isTaken({ load, masked, statements, imports }: LoadFile, name: string): boolean {
  if (
    statements.some((entry) => entry.name === name) ||
    imports.some(({ bindings }) => bindings.some(({ local }) => local === name))
  )
    return true
  const code = masked.slice(load!.body.start, load!.body.end)
  return usesOf(code, name).some(
    ({ index }) =>
      !/[{,;]\s*$/.test(code.slice(0, index)) ||
      !/^\s*\??\s*:/.test(code.slice(index + name.length)) ||
      !inBraces(code, index),
  )
}

const LITERAL = "\"[^\"]*\"|'[^']*'|\\d+|true|false|null"

/** The file with a load that takes `params` or the query apart in its parameter (`{ params: { id } }`) written with `{ params }` and `params.id`; the file itself when a name cannot be followed. */
function withoutNesting(file: LoadFile): LoadFile {
  const { load, masked, source } = file
  if (!load || masked[load.params.start] !== "{") return file
  const { body } = load
  const code = masked.slice(body.start, body.end)
  const edits: Edit[] = []
  for (const part of members(masked, load.params.start, closing(masked, load.params.start))) {
    const { start, end } = trimmed(masked, part)
    const of = /^(params|query|search)\s*:\s*(?=\{)/.exec(masked.slice(start, end))
    if (!of) continue
    const from = of[1]!
    const open = start + of[0].length
    if (closing(masked, open) !== end - 1 || new RegExp(`(?<![\\w$.])${from}(?![\\w$])`).test(code)) return file
    edits.push({ start, end, text: from })
    for (const inner of members(masked, open, end - 1)) {
      const at = trimmed(masked, inner)
      if (at.start === at.end) continue
      const found = new RegExp(`^([\\w$]+)(?:\\s*:\\s*([\\w$]+))?(?:\\s*=\\s*(${LITERAL}))?$`).exec(
        masked.slice(at.start, at.end),
      )
      if (!found) return file
      const [, key, local = key, other] = found
      const value =
        other === undefined ? `${from}.${key}` : `(${from}.${key} ?? ${source.slice(at.end - other.length, at.end)})`
      const uses = readAs(file, local!, value)
      if (!uses) return file
      edits.push(...uses)
    }
  }
  return edits.length ? parseLoadFile(file.path, applyEdits(source, edits)) : file
}

/** Whether the bracket around `at` is a brace, and not that of a template. */
function inBraces(masked: string, at: number): boolean {
  let depth = 0
  for (let open = at - 1; open >= 0; open--) {
    if (")]}".includes(masked[open]!)) depth++
    else if ("([{".includes(masked[open]!) && depth-- === 0) return masked[open] === "{" && masked[open - 1] !== "$"
  }
  return false
}

/** The file with a load whose pattern takes `draft` written with the event a handler gets; the file itself when the name cannot be followed. */
function withoutDraft(file: LoadFile): LoadFile {
  const { load, masked, source } = file
  const open = trimmed(masked, load!.params).start
  if (masked[open] !== "{") return file
  const close = closing(masked, open)
  const names = members(masked, open, close).map(({ start, end }) => source.slice(start, end).trim())
  if (!names.includes("draft") || (!names.includes("event") && isTaken(file, "event"))) return file
  const uses = readAs(file, "draft", DRAFT)
  if (!uses) return file
  const pattern = [...new Set(names.map((name) => (name === "draft" ? "event" : name)))].join(", ")
  return parseLoadFile(file.path, applyEdits(source, [{ start: open + 1, end: close, text: ` ${pattern} ` }, ...uses]))
}

/** The file with a load whose one parameter is a name (`ctx.params`) written as a pattern (`{ params }`), so both are read alike. */
export function withContextPattern(original: LoadFile): LoadFile {
  const file = withoutNesting(original)
  const { load, masked, source } = file
  if (!load) return file
  const params = trimmed(masked, load.params)
  const name = /^([\w$]+)\s*(?::[\s\S]*)?$/.exec(masked.slice(params.start, params.end))?.[1]
  if (!name) return withoutDraft(file)
  const used = new Set<string>()
  let text = ""
  let from = load.body.start
  for (const found of masked
    .slice(0, load.body.end)
    .matchAll(new RegExp(`(?<![\\w$.])${name.replaceAll("$", "\\$")}(?![\\w$])`, "g"))) {
    if (found.index < load.body.start) continue
    const member = /^\s*\??\.\s*([\w$]+)/.exec(masked.slice(found.index + name.length))
    if (!member)
      throw new LeftError(`it hands ${name} on as a whole; pass what is needed as the input of a handler`, found.index)
    const isDraft = member[1] === "draft"
    const own = isDraft ? "event" : member[1]!
    if (isTaken(file, own))
      throw new LeftError(`${own} of ${name} and another ${own} are in one file; rename one`, found.index)
    used.add(own)
    text += source.slice(from, found.index) + (isDraft ? DRAFT : own)
    from = found.index + name.length + member[0].length
  }
  text += source.slice(from)
  return parseLoadFile(
    file.path,
    `${source.slice(0, load.params.start)}${load.arrow && masked[load.params.start - 1] !== "(" ? "(" : ""}{ ${[...used].join(", ")} }${load.arrow && masked[load.params.start - 1] !== "(" ? ")" : ""}${source.slice(load.params.end, load.body.start)}${text}`,
  )
}

/** The names the load takes from its context; one a handler cannot get is a `LeftError`. */
export function contextOf({ load, masked }: LoadFile): Set<string> {
  const names = new Set<string>()
  const params = trimmed(masked, load!.params)
  if (params.start === params.end) return names
  const close = masked[params.start] === "{" ? closing(masked, params.start) : -1
  if (close === -1 || !/^\s*(?::[\s\S]*)?$/.test(masked.slice(close + 1, params.end)))
    throw new LeftError("the parameter of load is neither a name nor a plain pattern", params.start)
  for (const part of members(masked, params.start, close)) {
    const name = masked.slice(part.start, part.end).trim()
    if (!/^[\w$]+$/.test(name))
      throw new LeftError("the pattern of load renames, nests or defaults a value; write the names alone", part.start)
    if (!CONTEXT.includes(name))
      throw new LeftError(CONTEXT_REASONS[name] ?? `it takes ${name}, which a handler does not get`, part.start)
    names.add(name)
  }
  return names
}

/** Whether the load may take a value of its context in a form that does not name it: a rest, a computed key or the whole of it. */
export function hidesContext({ load, masked }: LoadFile): boolean {
  if (!load) return false
  const params = trimmed(masked, load.params)
  if (params.start === params.end) return false
  if (masked[params.start] === "{")
    return members(masked, params.start, closing(masked, params.start)).some(
      (part) => !/^\s*(?:[\w$]+\s*(?:[:=]|$)|$)/.test(masked.slice(part.start, part.end)),
    )
  const name = /^([\w$]+)\s*(?::[\s\S]*)?$/.exec(masked.slice(params.start, params.end))?.[1]?.replaceAll("$", "\\$")
  return (
    !name ||
    new RegExp(`(?<![\\w$.])${name}(?![\\w$])(?!\\s*\\??\\.\\s*[\\w$])`).test(
      masked.slice(load.body.start, load.body.end),
    )
  )
}

/** The offset after the operand at `at`: a name, a literal or a bracket with every call and member that follows. */
export function operandEnd(masked: string, start: number): number {
  let at = start
  const space = () => /^\s*/.exec(masked.slice(at))![0].length
  const fresh = /^new\s+/.exec(masked.slice(at))
  if (fresh) at += fresh[0].length
  const char = masked[at] ?? ""
  if ("([{".includes(char)) at = closing(masked, at) + 1
  else if (char === '"' || char === "'") at = masked.indexOf(char, at + 1) + 1
  else if (char === "`") at = templateEnd(masked, at)
  else at += /^[\w$]*/.exec(masked.slice(at))![0].length
  if (at <= start) return masked.length
  for (;;) {
    const next = at + space()
    const char = masked[next] ?? ""
    if (char === "`") at = templateEnd(masked, next)
    else if (char === "(" || char === "[") {
      if (next !== at && masked.slice(at, next).includes("\n")) return at
      const close = closing(masked, next)
      if (close === -1) return masked.length
      at = close + 1
    } else if (char === "<") {
      const close = typesEnd(masked, next)
      if (close === -1 || masked[close] !== "(") return at
      at = close
    } else {
      const member = /^(?:\?\.(?=[([])|\??\.\s*#?[\w$]+|!(?!=))/.exec(masked.slice(next))
      if (!member) return at
      at = next + member[0].length
    }
  }
}

function templateEnd(masked: string, open: number): number {
  let depth = 0
  for (let at = open + 1; at < masked.length; at++) {
    if (masked[at] === "{") depth++
    else if (masked[at] === "}") depth--
    else if (masked[at] === "`" && depth === 0) return at + 1
  }
  return masked.length
}

/** The offset after the `>` of the type arguments that open at `open`, or -1. */
export function typesEnd(masked: string, open: number): number {
  let angle = 0
  let nest = 0
  for (let at = open; at < masked.length; at++) {
    const char = masked[at]!
    if ("([{".includes(char)) nest++
    else if (")]}".includes(char)) {
      if (--nest < 0) return -1
    } else if (nest === 0 && char === "<") angle++
    else if (nest === 0 && char === ">" && masked[at - 1] !== "=" && --angle === 0) return at + 1
  }
  return -1
}

/** Each `await` of the span with its operand. */
export function awaitsOf(masked: string, { start, end }: Span): Span[] {
  return [...masked.slice(start, end).matchAll(/(?<![\w$.])await(?![\w$])\s*/g)].map(({ index, 0: text }) => ({
    start: start + index,
    end: operandEnd(masked, start + index + text.length),
  }))
}

/** The bodies of the functions written inside the span. */
export function nestedFunctions(masked: string, { start, end }: Span): Array<Span & { async: boolean }> {
  const found: Array<Span & { async: boolean }> = []
  const text = masked.slice(start, end)
  for (const { index } of text.matchAll(/=>/g)) {
    let at = start + index + 2
    while (/\s/.test(masked[at] ?? "")) at++
    let to = at
    if (masked[at] === "{") to = closing(masked, at) + 1
    else
      for (let depth = 0; to < end; to++) {
        if ("([{".includes(masked[to]!)) depth++
        else if (")]}".includes(masked[to]!) && depth-- === 0) break
        else if (depth === 0 && /[,;]/.test(masked[to]!)) break
      }
    found.push({
      start: at,
      end: to,
      async: /(?<![\w$.])async\s*(?:\([^()]*\)|[\w$]+)\s*(?::[^=]*)?$/.test(text.slice(0, index)),
    })
  }
  for (const { index, 0: head } of text.matchAll(/(?<![\w$.])(?:async\s+)?function(?![\w$])/g)) {
    const open = masked.indexOf("(", start + index)
    const brace = open === -1 ? -1 : masked.indexOf("{", closing(masked, open))
    if (brace !== -1 && brace < end)
      found.push({ start: brace, end: closing(masked, brace) + 1, async: head.startsWith("async") })
  }
  return found
}

/** Each `return` of the block that is the load's own, with the span of its value. */
export function returnsOf(masked: string, block: Span): Array<Span & { value: Span }> {
  const inside = nestedFunctions(masked, { start: block.start + 1, end: block.end - 1 })
  return [...masked.slice(block.start, block.end).matchAll(/(?<![\w$.])return(?![\w$])/g)].flatMap(({ index }) => {
    const start = block.start + index
    if (inside.some((range) => start >= range.start && start < range.end)) return []
    let end = start + 6
    for (let depth = 0; end < block.end; end++) {
      const char = masked[end]!
      if ("([{".includes(char)) depth++
      else if (")]}".includes(char) && depth-- === 0) break
      else if (depth === 0 && char === ";") break
      else if (
        depth === 0 &&
        char === "\n" &&
        masked.slice(start + 6, end).trim() !== "" &&
        !/[=+\-*/%&|?:,.<>(]\s*$/.test(masked.slice(start, end)) &&
        !/^\s*(?:[.?:+\-*/%&|=<>,]|as\s|satisfies\s)/.test(masked.slice(end))
      )
        break
    }
    return [{ start, end, value: trimmed(masked, { start: start + 6, end }) }]
  })
}

/** What a piece of the load reads of the URL and of the request. */
export interface Usage {
  /** The names read from `params`; every name of the route when `all` is set. */
  params: Set<string>
  all: boolean
  query: Set<string>
  /** The name the load reads the query by. */
  source?: "query" | "search"
  event: boolean
  signal: boolean
}

export function usageOf({ masked, source }: LoadFile, context: ReadonlySet<string>, spans: Span[]): Usage {
  const usage: Usage = { params: new Set(), all: false, query: new Set(), event: false, signal: false }
  for (const name of context)
    for (const span of spans)
      for (const { index } of masked
        .slice(span.start, span.end)
        .matchAll(new RegExp(`(?<![\\w$])(?<!(?<!\\.\\.)\\.)${name}(?![\\w$])`, "g"))) {
        const at = span.start + index
        const after = masked.slice(at + name.length, span.end)
        if (/^\s*:/.test(after) && /[{,]\s*$/.test(masked.slice(span.start, at))) continue
        if (name === "event") {
          const isDraft = /(?<![\w$.])useDraftMode\(\s*$/.test(masked.slice(span.start, at)) && /^\s*\)/.test(after)
          if (!isDraft && !/^\s*\??\.\s*request\s*\??\.\s*headers\s*\??\.\s*(?:get|has)\s*\(/.test(after))
            throw new LeftError("it uses the request for more than reading a header; write the handler by hand", at)
          usage.event = true
        } else if (name === "signal") usage.signal = true
        else {
          const bracket = /^\s*(?:\?\.)?\[\s*(["'])/.exec(after)
          const key = bracket
            ? source.slice(
                at + name.length + bracket[0].length,
                masked.indexOf(bracket[1]!, at + name.length + bracket[0].length),
              )
            : /^\s*\??\.\s*([\w$]+)(?!\s*\()/.exec(after)?.[1]
          if (name === "params") {
            if (key === undefined) usage.all = true
            else usage.params.add(key)
          } else {
            if (key === undefined)
              throw new LeftError(
                `it passes the whole ${name} on, and a read names each query key; write searchParam("…") for those the handler reads`,
                at,
              )
            if (usage.source !== undefined && usage.source !== name)
              throw new LeftError("it reads both query and search; read one of them", at)
            usage.source = name as "query" | "search"
            usage.query.add(key)
          }
        }
      }
  return usage
}
