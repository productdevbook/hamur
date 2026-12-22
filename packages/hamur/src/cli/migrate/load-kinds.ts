import { closing, mask, members, parseImports } from "../../build/source-scan.ts"
import { SCRIPT_FILE } from "../../scan/pages.ts"
import {
  awaitsOf,
  functionOf,
  nestedFunctions,
  operandEnd,
  parseLoadFile,
  peeled,
  returnsOf,
  trimmed,
  typesEnd,
  valueEnd,
  wordAt,
  type LoadFile,
  type Span,
  type Statement,
} from "./load-file.ts"

/** The app's files as the plan has them so far, and where a specifier leads. */
export interface AppFiles {
  text(path: string): string | undefined
  /** The path of the app's own file a specifier names; `undefined` for a package and for one that is not found. */
  resolve(from: string, specifier: string): string | undefined
  /** The door, `server/index.ts`. */
  door: string
}

/** Whether a call gives a promise; `unknown` when the text does not say. */
export type CallKind = "sync" | "promise" | "unknown"

const APP_SYNC = new Set([
  "createError",
  "forbidden",
  "notFound",
  "permanentRedirect",
  "redirect",
  "rewrite",
  "unauthorized",
])
const KEYWORDS = new Set(
  "if for while switch catch function return await typeof void new throw async delete in of do else yield super".split(
    " ",
  ),
)
/** Methods of the values of the language, which give no promise of their own. */
const PLAIN_METHODS = new Set(
  "add at charAt charCodeAt codePointAt concat delete endsWith entries every fill filter find findIndex findLast findLastIndex flat flatMap forEach get getDate getDay getFullYear getHours getMinutes getMonth getSeconds getTime has includes indexOf join keys lastIndexOf localeCompare map match matchAll normalize padEnd padStart pop push reduce reduceRight repeat replace replaceAll reverse set shift slice some sort splice split startsWith substring toFixed toISOString toJSON toLocaleDateString toLocaleLowerCase toLocaleString toLocaleTimeString toLocaleUpperCase toLowerCase toPrecision toReversed toSorted toSpliced toString toUpperCase trim trimEnd trimStart unshift values with".split(
    " ",
  ),
)
/** The methods of `PLAIN_METHODS` a client of a store often has too, with a promise. */
const STORE_METHODS = new Set("add at concat delete entries fill find get has keys match set values with".split(" "))
const PLAIN_OBJECTS = new Set(
  "Array BigInt Boolean Date Intl JSON Math Number Object String Symbol URL console".split(" "),
)
const PLAIN_CLASSES = new Set("Array Date Error Map RangeError Set TypeError URL URLSearchParams".split(" "))
const PLAIN_FUNCTIONS = new Set(
  "Array BigInt Boolean Date Error Number Object RangeError String Symbol TypeError atob btoa clearInterval clearTimeout decodeURI decodeURIComponent encodeURI encodeURIComponent isFinite isNaN parseFloat parseInt queueMicrotask setInterval setTimeout structuredClone".split(
    " ",
  ),
)
const MAYBE_ASYNC = /(?<![\w$.])(?:async|await|Promise)(?![\w$])|(?<![\w$.])import\s*\(|\.\s*then\s*\(/
const DEPTH = 6

const named = (name: string): string => name.replaceAll("$", "\\$")

export const isDoor = (files: AppFiles, from: string, specifier: string): boolean =>
  specifier === "#server" || files.resolve(from, specifier) === files.door

/** Whether calling what `path` exports as `name` gives a promise. */
function exportKind(files: AppFiles, path: string, name: string, depth: number): CallKind {
  const source = SCRIPT_FILE.test(path) && depth < DEPTH ? files.text(path) : undefined
  if (source === undefined) return "unknown"
  let file: LoadFile
  try {
    file = parseLoadFile(path, source)
  } catch {
    return "unknown"
  }
  const own = file.statements.find((statement) => statement.exported && statement.name === name)
  if (own) return statementKind(files, file, own, depth)
  for (const found of file.masked.matchAll(/(?<![\w$.])export\s*\{([^}]*)\}\s*(from\s*["'])?/g))
    for (const part of found[1]!.split(",")) {
      const [local, exported = local] = part.trim().split(/\s+as\s+/)
      if (exported !== name) continue
      if (found[2] === undefined) return callKind(files, file, local!, { start: 0, end: 0 }, depth + 1)
      const from = found.index + found[0].length
      const target = files.resolve(path, source.slice(from, file.masked.indexOf(found[0].at(-1)!, from)))
      return target === undefined ? "unknown" : exportKind(files, target, local!, depth + 1)
    }
  return "unknown"
}

function statementKind(files: AppFiles, file: LoadFile, statement: Statement, depth: number): CallKind {
  const { masked } = file
  let found
  try {
    found = functionOf(masked, statement)
  } catch {
    return "unknown"
  }
  if (!found) return "unknown"
  if (found.async) return "promise"
  if (found.returns)
    return /Promise|Async/.test(masked.slice(found.returns.start, found.returns.end)) ? "promise" : "sync"
  if (MAYBE_ASYNC.test(masked.slice(found.body.start, found.body.end))) return "unknown"
  return pendingOf(files, file, found.body, found.body, depth + 1).length ? "unknown" : "sync"
}

/** Whether a call of `name` in `file` gives a promise; `body` is the function the call is in. */
export function callKind(files: AppFiles, file: LoadFile, name: string, body: Span, depth = 0): CallKind {
  if (depth > DEPTH) return "unknown"
  const text = file.masked.slice(body.start, body.end)
  const local = new RegExp(`(?<![\\w$.])(?:const|let|var)\\s+${named(name)}\\s*(?::[^=]+)?=\\s*`).exec(text)
  if (local) {
    const from = local.index + local[0].length
    const [own] = nestedFunctions(text, { start: from, end: text.length })
    const code = own ? text.slice(from, own.end) : ""
    if (!own) return "unknown"
    if (MAYBE_ASYNC.test(code)) return "promise"
    const span = { start: body.start + own.start, end: body.start + own.end }
    return pendingOf(files, file, span, body, depth + 1).length ? "unknown" : "sync"
  }
  if (new RegExp(`(?<![\\w$.])(?:const|let|var)\\s*[{[][^=]*(?<![\\w$])${named(name)}(?![\\w$])[^=]*=`).test(text))
    return "unknown"
  const statement = file.statements.find((entry) => entry.kind !== "import" && entry.name === name)
  if (statement) return statementKind(files, file, statement, depth)
  for (const { specifier, bindings } of file.imports) {
    const binding = bindings.find((entry) => entry.local === name)
    if (!binding) continue
    if (isDoor(files, file.path, specifier)) return "promise"
    if (specifier === "hamur/app") return APP_SYNC.has(binding.imported) ? "sync" : "unknown"
    const target = files.resolve(file.path, specifier)
    return target === undefined || binding.kind !== "named"
      ? "unknown"
      : exportKind(files, target, binding.imported, depth + 1)
  }
  if (name === "fetch" || name === "$fetch") return "promise"
  return PLAIN_FUNCTIONS.has(name) ? "sync" : "unknown"
}

/** Whether the call of `method`, whose arguments open at `open`, on the value of `span` gives data. */
function callsPlain(
  files: AppFiles,
  file: LoadFile,
  method: string,
  open: number,
  span: Span,
  body: Span,
  depth: number,
): boolean {
  if (!PLAIN_METHODS.has(method)) return false
  const { masked } = file
  const known =
    STORE_METHODS.has(method) &&
    !/\.\s*headers\s*$/.test(masked.slice(span.start, span.end)) &&
    !/^\(\s*(?:[\w$]+|\([^()]*\))\s*=>/.test(masked.slice(open))
  return isPlain(files, file, span, body, depth + 1, known)
}

/** Whether the expression is data: a value of the language, what an `await` gives, or a part of one. A client whose methods may give promises is none. With `known`, what an `await` gives is none either: it may be such a client. */
function isPlain(files: AppFiles, file: LoadFile, span: Span, body: Span, depth: number, known = false): boolean {
  if (depth > DEPTH) return false
  const { masked } = file
  let at = peeled(masked, span)
  if (masked[at.end - 1] === ";") at = peeled(masked, { start: at.start, end: at.end - 1 })
  for (const word of ["satisfies", "as"]) {
    const cut = wordAt(masked, at, word)
    if (cut !== -1) at = peeled(masked, { start: at.start, end: cut })
  }
  const inside = (part: Span) => isPlain(files, file, part, body, depth + 1, known)
  const text = masked.slice(at.start, at.end)
  if (!text || /^(?:async|function|class)(?![\w$])/.test(text)) return false
  if (/^await(?![\w$])/.test(text))
    return (
      !known &&
      (operandEnd(masked, at.start + /^await\s*/.exec(text)![0].length) >= at.end || !/\?\?|\|\||&&|\?/.test(text))
    )
  if (/^(?:[!~+-]|typeof(?![\w$]))/.test(text)) return true
  const end = Math.min(operandEnd(masked, at.start), at.end)
  const rest = trimmed(masked, { start: end, end: at.end })
  if (rest.start < rest.end) {
    const operator = /^(\?\?|\|\||&&|\?)/.exec(masked.slice(rest.start, rest.end))?.[1]
    if (!operator)
      return /^(?:[=!]==?|[<>+*/%&|^-]|(?:in|instanceof)(?![\w$]))/.test(masked.slice(rest.start, rest.end))
    if (operator !== "?") return inside({ start: at.start, end }) && inside({ start: rest.start + 2, end: rest.end })
    let colon = -1
    for (let i = rest.start + 1, nest = 0; i < rest.end && colon === -1; i++) {
      if ("([{".includes(masked[i]!)) nest++
      else if (")]}".includes(masked[i]!)) nest--
      else if (nest === 0 && masked[i] === ":") colon = i
    }
    return colon !== -1 && inside({ start: rest.start + 1, end: colon }) && inside({ start: colon + 1, end: rest.end })
  }
  let next = at.start
  const char = text[0]!
  if (/["'`\d]/.test(char)) next = /\d/.test(char) ? at.end : literalEnd(masked, next)
  else if (char === "(") {
    const close = closing(masked, next)
    if (!inside({ start: next + 1, end: close })) return false
    next = close + 1
  } else if (char === "[" || char === "{") {
    const close = closing(masked, next)
    for (const part of members(masked, next, close)) {
      const item = trimmed(masked, part)
      if (item.start === item.end) continue
      const code = masked.slice(item.start, item.end)
      const skip =
        /^\.\.\./.exec(code) ?? (char === "{" ? /^(?:[\w$]+|["'][^"']*["']|\[[^\]]*\])\s*:/.exec(code) : null)
      if (char === "{" && !skip && !/^[\w$]+$/.test(code)) return false
      if (!inside({ start: item.start + (skip?.[0].length ?? 0), end: item.end })) return false
    }
    next = close + 1
  } else {
    const made = /^new\s+([\w$]+)\s*(?:<[^()]*>)?\s*\(/.exec(text)
    const name = made?.[1] ?? /^[\w$]+/.exec(text)?.[0]
    if (!name) return false
    if (made) {
      if (!PLAIN_CLASSES.has(name)) return false
      next = closing(masked, next + made[0].length - 1) + 1
    } else {
      next += name.length
      const open = callAt(masked, next)
      if (/^(?:true|false|null|undefined)$/.test(name)) return true
      if (open !== -1) {
        if (!PLAIN_FUNCTIONS.has(name) && !givesPlain(files, file, name, body, depth + 1, known)) return false
        next = closing(masked, open) + 1
      } else if (PLAIN_OBJECTS.has(name)) {
        const method = /^\s*\.\s*([\w$]+)/.exec(masked.slice(next))
        if (!method || method[1] === "fromAsync") return false
        next += method[0].length
        const args = callAt(masked, next)
        if (args !== -1) next = closing(masked, args) + 1
      } else if (!isPlainName(files, file, name, body, depth + 1, known)) return false
    }
  }
  while (next < end) {
    const member = /^\s*(?:!|\??\.\s*#?([\w$]+)|(?:\?\.)?\s*(?=\[))/.exec(masked.slice(next, end))
    if (!member) return false
    next += member[0].length
    if (masked[next] === "[") {
      next = closing(masked, next) + 1
      continue
    }
    const open = member[1] === undefined ? -1 : callAt(masked, next)
    if (open === -1) continue
    const before = { start: at.start, end: next - member[0].length }
    if (!callsPlain(files, file, member[1]!, open, before, body, depth)) return false
    next = closing(masked, open) + 1
  }
  return true
}

const literalEnd = (masked: string, start: number): number => {
  if (masked[start] !== "`") return masked.indexOf(masked[start]!, start + 1) + 1
  let depth = 0
  for (let at = start + 1; at < masked.length; at++) {
    if (masked[at] === "{") depth++
    else if (masked[at] === "}") depth--
    else if (masked[at] === "`" && depth === 0) return at + 1
  }
  return masked.length
}

/** Where the arguments of a call open after a name that ends at `at`, or -1. */
function callAt(masked: string, at: number): number {
  let open = at + /^\s*(?:\?\.)?\s*/.exec(masked.slice(at))![0].length
  if (masked[open] === "<") {
    const close = typesEnd(masked, open)
    if (close === -1) return -1
    open = close
  }
  return masked[open] === "(" ? open : -1
}

/** Whether what the app's function `name` returns is data. */
function givesPlain(files: AppFiles, file: LoadFile, name: string, body: Span, depth: number, known: boolean): boolean {
  if (depth > DEPTH || callKind(files, file, name, body, depth) !== "sync") return false
  const found = declarationOf(files, file, name, depth)
  if (!found) return false
  const own = functionOf(found.file.masked, found.statement)
  if (!own) return false
  const results = own.block ? returnsOf(found.file.masked, own.body).map(({ value }) => value) : [own.body]
  return results.length > 0 && results.every((value) => isPlain(files, found.file, value, own.body, depth + 1, known))
}

/** The top-level declaration behind a name of the file, in it or in the app's file it is imported from. */
function declarationOf(
  files: AppFiles,
  file: LoadFile,
  name: string,
  depth: number,
): { file: LoadFile; statement: Statement } | undefined {
  if (depth > DEPTH) return undefined
  const statement = file.statements.find((entry) => entry.kind !== "import" && entry.name === name)
  if (statement) return { file, statement }
  for (const { specifier, bindings } of file.imports) {
    const binding = bindings.find((entry) => entry.local === name)
    if (!binding) continue
    const target = binding.kind === "named" ? files.resolve(file.path, specifier) : undefined
    const source = target !== undefined && SCRIPT_FILE.test(target) ? files.text(target) : undefined
    if (source === undefined) return undefined
    try {
      const other = parseLoadFile(target!, source)
      const own = declarationOf(files, other, binding.imported, depth + 1)
      return own?.statement.exported || own?.file !== other ? own : undefined
    } catch {
      return undefined
    }
  }
  return undefined
}

/** The span of the value a `const` or `let` of the statement holds. */
function initialOf(masked: string, statement: Span): Span | undefined {
  const found = /^(?:export\s+)?(?:const|let|var)\s+[\w$]+\s*(?::(?:[^=]|=>)+)?=(?![=>])\s*/.exec(
    masked.slice(statement.start, statement.end),
  )
  return found ? { start: statement.start + found[0].length, end: statement.end } : undefined
}

function isPlainName(
  files: AppFiles,
  file: LoadFile,
  name: string,
  body: Span,
  depth: number,
  known: boolean,
): boolean {
  if (depth > DEPTH) return false
  const { masked } = file
  const text = masked.slice(body.start, body.end)
  const own = named(name)
  const local = new RegExp(
    `(?<![\\w$.])(?:const|let|var)\\s+(?:${own}(?![\\w$])|[{[](?:[^=;]|=(?!\\s*await))*?(?<![\\w$])${own}(?![\\w$])[^=;]*[}\\]])\\s*(?::(?:[^=;]|=>)+)?(=(?![=>])|of(?![\\w$]))\\s*`,
  ).exec(text)
  if (local) {
    const start = body.start + local.index + local[0].length
    return isPlain(files, file, { start, end: valueEnd(masked, start, body.end) }, body, depth + 1, known)
  }
  if (new RegExp(`(?<![\\w$.])(?:const|let|var|function)\\s+${own}(?![\\w$])`).test(text)) return false
  const item = new RegExp(
    `\\.\\s*([\\w$]+)\\s*\\(\\s*(?:async\\s*)?(?:${own}(?=\\s*=>)|\\([^()]*(?<![\\w$.])${own}(?![\\w$])[^()]*\\)(?=\\s*(?::[^=]+)?=>))`,
  ).exec(text)
  if (item) return !known && PLAIN_METHODS.has(item[1]!)
  const holder = [file.load, ...file.statements.map((entry) => safeFunction(masked, entry))].find(
    (entry) => entry?.body.start === body.start && entry.body.end === body.end,
  )
  if (holder) {
    const params = masked.slice(holder.params.start, holder.params.end)
    if (holder === file.load || holder.body.start === file.load?.body.start) {
      if (
        ["params", "query", "search", "event", "signal"].includes(name) &&
        new RegExp(`(?<![\\w$])${own}(?![\\w$])`).test(params)
      )
        return true
    }
    if (new RegExp(`(?<![\\w$.])${own}(?![\\w$])`).test(params))
      return new RegExp(
        `(?<![\\w$.])${own}\\s*\\??\\s*:\\s*(?:readonly\\s+)?(?:string|number|boolean)(?:\\[\\])*\\s*(?:[,=|]|$)`,
      ).test(params)
  }
  const found = declarationOf(files, file, name, depth)
  const value = found && initialOf(found.file.masked, found.statement)
  if (value) return isPlain(files, found.file, value, { start: 0, end: 0 }, depth + 1, known)
  return file.imports.some(
    ({ specifier, bindings }) => specifier.endsWith(".json") && bindings.some(({ local }) => local === name),
  )
}

const safeFunction = (masked: string, statement: Statement) => {
  try {
    return functionOf(masked, statement)
  } catch {
    return undefined
  }
}

/** Whether a top-level value of the app may be a promise. */
function maybePromise(files: AppFiles, file: LoadFile, name: string, body: Span, depth: number): boolean {
  if (
    new RegExp(`(?<![\\w$.])(?:const|let|var)\\s[^=;]*(?<![\\w$])${named(name)}(?![\\w$])`).test(
      file.masked.slice(body.start, body.end),
    )
  )
    return false
  const found = declarationOf(files, file, name, depth)
  const value = found?.statement.kind === "value" ? initialOf(found.file.masked, found.statement) : undefined
  if (!value || safeFunction(found!.file.masked, found!.statement)) return false
  const code = found!.file.masked.slice(value.start, value.end)
  if (/^(?:[[{]|new\s+(?!Promise))/.test(code) && !/(?<![\w$.])Promise(?![\w$])/.test(code)) return false
  return pendingOf(files, found!.file, value, { start: 0, end: 0 }, depth + 1).length > 0
}

export interface Pending extends Span {
  /** The text does not say that it is a promise. */
  unsure: boolean
}

/** The calls of the span whose promise nothing awaits, outermost first. */
export function pendingOf(files: AppFiles, file: LoadFile, span: Span, body: Span, depth = 0): Pending[] {
  const { masked } = file
  const awaited = awaitsOf(masked, span)
  const found: Pending[] = []
  const add = (start: number, unsure: boolean) => found.push({ start, end: operandEnd(masked, start), unsure })
  const text = masked.slice(span.start, span.end)
  for (const { index } of text.matchAll(/(?<![\w$.])(?:new\s+Promise|Promise\s*\.\s*\w+\s*(?=[(<])|import\s*(?=\())/g))
    add(span.start + index, false)
  for (const { start, async } of nestedFunctions(masked, span))
    if (async) found.push({ start, end: start + 1, unsure: false })
  for (const { index, 0: name } of text.matchAll(/(?<![\w$.#]|\.\s)[A-Za-z_$][\w$]*/g)) {
    const start = span.start + index
    if (
      KEYWORDS.has(name) ||
      name === "Promise" ||
      /(?<![\w$.])(?:new|function|const|let|var)\s+$/.test(text.slice(0, index))
    )
      continue
    const kind = chainKind(files, file, name, start, body, depth)
    if (kind === "sync" || (kind === "unknown" && isDropped(masked, start, span))) continue
    add(start, kind === "unknown")
  }
  for (const { index, 1: method } of text.matchAll(/[)\]"'`]\s*\??\.\s*([\w$]+)\s*(?=\()/g)) {
    const at = span.start + index
    if (found.some(({ start, end }) => at >= start && at < end) || startsChain(masked, at)) continue
    if (/^(?:then|catch|finally)$/.test(method!)) found.push({ start: at, end: at + 1, unsure: true })
    else if (!isPlainBefore(files, file, at, method!, masked.indexOf("(", at + 1), body, depth))
      found.push({ start: at, end: at + 1, unsure: true })
  }
  const free = found
    .filter(({ start }) => !awaited.some((range) => start >= range.start && start < range.end))
    .sort((a, b) => a.start - b.start || b.end - a.end)
  const outer: Pending[] = []
  for (const entry of free)
    if (!outer.some(({ start, end }) => entry.start >= start && entry.start < end)) outer.push(entry)
  return outer
}

/** Whether the calls of the chain that starts with `name` at `start` give a promise. */
function chainKind(files: AppFiles, file: LoadFile, name: string, start: number, body: Span, depth: number): CallKind {
  if (depth > DEPTH) return "unknown"
  const { masked } = file
  const end = operandEnd(masked, start)
  let at = start + name.length
  let open = callAt(masked, at)
  if (open !== -1) {
    const kind = callKind(files, file, name, body, depth)
    if (kind !== "sync") return kind === "unknown" && THENS.test(ownText(masked, at, end)) ? "promise" : kind
    at = closing(masked, open) + 1
  } else if (
    !/^\s*[?!]?\.?\s*[.[]/.test(masked.slice(at, at + 40)) &&
    !/^\s*:/.test(masked.slice(at)) &&
    maybePromise(files, file, name, body, depth + 1)
  )
    return "unknown"
  for (;;) {
    const member = /^\s*(?:!(?!=)|\??\.\s*#?([\w$]+)|(?:\?\.)?\s*(?=\[))/.exec(masked.slice(at, end))
    if (!member) return "sync"
    const from = at
    at += member[0].length
    if (masked[at] === "[") {
      at = closing(masked, at) + 1
      continue
    }
    open = member[1] === undefined ? -1 : callAt(masked, at)
    if (open === -1) continue
    if (/^(?:then|catch|finally)$/.test(member[1]!)) return "promise"
    const plain =
      from === start + name.length && PLAIN_OBJECTS.has(name)
        ? member[1] !== "fromAsync"
        : callsPlain(files, file, member[1]!, open, { start, end: from }, body, depth)
    if (!plain) return THENS.test(ownText(masked, at, end)) ? "promise" : "unknown"
    at = closing(masked, open) + 1
  }
}

const THENS = /\.\s*(?:then|catch|finally)\s*\(/

/** The text of the span without what stands in its brackets. */
function ownText(masked: string, start: number, end: number): string {
  let depth = 0
  let text = ""
  for (let at = start; at < end; at++) {
    if (")]}".includes(masked[at]!)) depth--
    if (depth === 0) text += masked[at]
    if ("([{".includes(masked[at]!)) depth++
  }
  return text
}

/** Whether the call is a statement of its own, whose value nothing takes. */
function isDropped(masked: string, start: number, span: Span): boolean {
  const before = masked.slice(span.start, start)
  if (!/^\s*(?:[;}\n]|$)/.test(masked.slice(operandEnd(masked, start), span.end)) || span.start === start) return false
  if (/[;{}]\s*$/.test(before)) return true
  return (
    /\n\s*$/.test(before) && !/(?:[=+\-*/%&|?:,.<>([!]|(?<![\w$.])(?:return|await|typeof|in|of|else))\s*$/.test(before)
  )
}

/** The offset the bracket or the literal that ends at `at` opens at. */
function opened(masked: string, at: number): number {
  const char = masked[at]!
  if (/["'`]/.test(char)) return masked.lastIndexOf(char, at - 1)
  let depth = 0
  for (let from = at; from >= 0; from--) {
    if (")]}".includes(masked[from]!)) depth++
    else if ("([{".includes(masked[from]!) && --depth === 0) return from
  }
  return -1
}

/** Whether what ends at `at` is a part of a chain that starts with a name, which `chainKind` reads. */
function startsChain(masked: string, at: number): boolean {
  for (let from = opened(masked, at); from > 0; from = opened(masked, from)) {
    const before = masked.slice(0, from).trimEnd()
    if (/[\w$>]$/.test(before)) return !/(?:^|[^\w$.])(?:return|await|typeof|in|of|case|else)$|=>$/.test(before)
    if (!/[)\]]$/.test(before)) return false
    from = before.length - 1
  }
  return false
}

function isPlainBefore(
  files: AppFiles,
  file: LoadFile,
  at: number,
  method: string,
  open: number,
  body: Span,
  depth: number,
): boolean {
  const from = opened(file.masked, at)
  return from !== -1 && callsPlain(files, file, method, open, { start: from, end: at + 1 }, body, depth)
}

/** The values the load gives back: that of its expression, or of each `return` of its own. */
export const resultsOf = ({ masked, load }: LoadFile): Span[] =>
  load!.block ? returnsOf(masked, load!.body).map(({ value }) => value) : [load!.body]

const SFC_FILE = /\.(?:vue|svelte)$/

/** What a file imports, with the specifiers of its `export … from` lines. */
export function specifiersOf(path: string, source: string): string[] {
  const jsx = !/\.[cm]?ts$/.test(path)
  const code = SFC_FILE.test(path)
    ? [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script/g)].map((found) => found[1]!)
    : SCRIPT_FILE.test(path)
      ? [source]
      : []
  return code.flatMap((text) => {
    const masked = mask(text, { jsx })
    return [
      ...parseImports(text, masked).flatMap(({ typeOnly, specifier }) => (typeOnly ? [] : [specifier])),
      ...[
        ...masked.matchAll(
          /(?<![\w$.])(?:export\s*(?:\*(?:\s*as\s+[\w$]+)?|\{[^}]*\})\s*from\s*|import\s*\(\s*)(["'])/g,
        ),
      ].map((found) => {
        const from = found.index + found[0].length
        return text.slice(from, masked.indexOf(found[1]!, from))
      }),
    ]
  })
}
