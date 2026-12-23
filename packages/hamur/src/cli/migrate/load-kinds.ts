import { closing, findCalls, jsxOf, mask, members, parseImports } from "../../build/source-scan.ts"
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
  /** The specifier names neither a package nor a file that was found. */
  missing(from: string, specifier: string): boolean
  /** The paths a pattern of `import.meta.glob` stands for, each with its `*`. */
  places(from: string, pattern: string): string[]
  /** The files such a path stands for. */
  matching(place: string): string[]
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
  "add at charAt charCodeAt codePointAt concat delete endsWith entries every fill filter find findIndex findLast findLastIndex flat flatMap forEach format formatRange formatRangeToParts formatToParts get getDate getDay getFullYear getHours getMinutes getMonth getSeconds getTime has includes indexOf join keys lastIndexOf localeCompare map match matchAll normalize padEnd padStart pop push reduce reduceRight repeat replace replaceAll reverse set shift slice some sort splice split startsWith substring toFixed toISOString toJSON toLocaleDateString toLocaleLowerCase toLocaleString toLocaleTimeString toLocaleUpperCase toLowerCase toPrecision toReversed toSorted toSpliced toString toUpperCase trim trimEnd trimStart unshift values with".split(
    " ",
  ),
)
/** The methods of `PLAIN_METHODS` a client of a store often has too, with a promise. */
const STORE_METHODS = new Set(
  "add at concat delete entries fill find format get has keys match set values with".split(" "),
)
const PLAIN_OBJECTS = new Set(
  "Array BigInt Boolean Date Intl JSON Math Number Object String Symbol URL console".split(" "),
)
const PLAIN_CLASSES = new Set(
  "Array Date Error Intl.DateTimeFormat Intl.NumberFormat Map RangeError Set TypeError URL URLSearchParams".split(" "),
)
const PLAIN_FUNCTIONS = new Set(
  "Array BigInt Boolean Date Error Number Object RangeError String Symbol TypeError atob btoa clearInterval clearTimeout decodeURI decodeURIComponent encodeURI encodeURIComponent isFinite isNaN parseFloat parseInt queueMicrotask setInterval setTimeout structuredClone useDraftMode".split(
    " ",
  ),
)
const MAYBE_ASYNC = /(?<![\w$.])(?:async|await|Promise)(?![\w$])|(?<![\w$.])import\s*\(|\.\s*then\s*\(/
const DEPTH = 10
/** Methods that give what the function they are handed gives. */
const MAPPERS = new Set("flatMap map reduce reduceRight".split(" "))
const ENV = /^(?:import\s*\.\s*meta|process|Bun)\s*\.\s*env(?![\w$])/
const PLAIN_TYPES = new Set(
  "Array Date Map Partial Pick Omit ReadonlyArray ReadonlyMap ReadonlySet Record Required Readonly Set URL string number boolean bigint null undefined void true false readonly keyof typeof const".split(
    " ",
  ),
)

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
  if (found.returns) {
    const type = masked.slice(found.returns.start, found.returns.end)
    if (/Promise|Async/.test(type)) return "promise"
    if (typePlain(files, file, type, depth)) return "sync"
  }
  if (MAYBE_ASYNC.test(masked.slice(found.body.start, found.body.end))) return "unknown"
  return pendingOf(files, file, found.body, found.body, depth + 1).length ? "unknown" : "sync"
}

/** Whether each name of the type is one of the language, or a type of the app made of those. */
function typePlain(files: AppFiles, file: LoadFile, type: string, depth: number): boolean {
  if (depth > DEPTH || /=>|\(/.test(type)) return false
  return [...type.matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*(?!\s*\??:)/g)].every(({ 0: name }) => {
    if (PLAIN_TYPES.has(name)) return true
    const found = declarationOf(files, file, name, depth + 1)
    if (found?.statement.kind !== "type") return false
    const text = found.file.masked.slice(found.statement.start, found.statement.end)
    return typePlain(
      files,
      found.file,
      text
        .replace(/^(?:export\s+)?(?:declare\s+)?(?:interface|type)\s+[\w$]+/, "")
        .replace(/(?<![\w$])extends(?![\w$])/g, ""),
      depth + 1,
    )
  })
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

const INLINE = /^(?:async\s*)?(?:function(?![\w$])|[\w$]+\s*=>|\()/

const argumentsOf = (masked: string, open: number): Span[] =>
  members(masked, open, closing(masked, open))
    .map((part) => trimmed(masked, part))
    .filter(({ start, end }) => end > start)

/** Whether a function handed to a method gives no promise; one written in place is read with the code around it. */
function givesData(files: AppFiles, file: LoadFile, at: Span | undefined, body: Span, depth: number): boolean {
  const text = at && file.masked.slice(at.start, at.end)
  if (!text) return false
  if (INLINE.test(text) && /=>|^(?:async\s+)?function/.test(text)) return true
  return /^[\w$]+$/.test(text) && callKind(files, file, text, body, depth + 1) === "sync"
}

/** The offsets of the operators of `pattern` that stand in the span outside every bracket. */
function operatorsAt(masked: string, { start, end }: Span, pattern: RegExp): Array<Span> {
  const found: Span[] = []
  let depth = 0
  for (let at = start; at < end; at++) {
    if ("([{".includes(masked[at]!)) depth++
    else if (")]}".includes(masked[at]!)) depth--
    else if (depth === 0) {
      const types = masked[at] === "<" ? typesEnd(masked, at) : -1
      if (types !== -1 && masked[types] === "(") {
        at = types - 1
        continue
      }
      pattern.lastIndex = at
      const match = pattern.exec(masked)
      if (!match) continue
      found.push({ start: at, end: at + match[0].length })
      at += match[0].length - 1
    }
  }
  return found
}

/** What the expression may be the value of: the sides of a `? :`, a `??`, a `||`, a `&&` or a comma; the expression itself when it has none. */
function alternatives(masked: string, span: Span): Span[] {
  for (const pattern of [/,/y, /\?(?![?.])|\?(?=\.\d)|\?\?|\?\.|:/y, /\?\?|\|\||&&/y]) {
    let marks = operatorsAt(masked, span, pattern).filter(({ start, end }) => masked.slice(start, end) !== "?.")
    if (pattern.source.includes(":")) {
      marks = marks.filter(({ start, end }) => masked.slice(start, end) !== "??")
      if (masked[marks[0]?.start ?? -1] !== "?") continue
      let open = 0
      const colon = marks.find(({ start }) => (masked[start] === "?" ? (open++, false) : --open === 0))
      if (!colon) return []
      return [
        { start: marks[0]!.end, end: colon.start },
        { start: colon.end, end: span.end },
      ]
    }
    if (marks.length)
      return [span.start, ...marks.map(({ end }) => end)].map((start, index) => ({
        start,
        end: marks[index]?.start ?? span.end,
      }))
  }
  return [span]
}

const uncast = (masked: string, span: Span): Span => {
  let at = span
  for (const word of ["satisfies", "as"]) {
    const cut = wordAt(masked, at, word)
    if (cut !== -1) at = peeled(masked, { start: at.start, end: cut })
  }
  return at
}

/** Where a value the load returns is not known to be data and is no promise of `pending` either; `undefined` when all of it is known. */
export function unknownIn(
  files: AppFiles,
  file: LoadFile,
  span: Span,
  body: Span,
  pending: readonly Pending[],
): number | undefined {
  const { masked } = file
  const all = peeled(masked, span)
  if (all.start === all.end || pending.some(({ start }) => start === all.start)) return undefined
  const inside = (part: Span) => unknownIn(files, file, part, body, pending)
  const first = (parts: Span[]) => parts.map(inside).find((at) => at !== undefined)
  if (operatorsAt(masked, all, /=>/y).length) return all.start
  const sides = alternatives(masked, all)
  if (sides.length !== 1) return sides.length ? first(sides) : all.start
  const at = uncast(masked, all)
  const char = masked[at.start]!
  if ("[{".includes(char) && closing(masked, at.start) === at.end - 1) {
    for (const part of members(masked, at.start, at.end - 1)) {
      const item = trimmed(masked, part)
      if (item.start === item.end) continue
      const code = masked.slice(item.start, item.end)
      const key = /^\.\.\./.exec(code) ?? (char === "{" ? /^(?:[\w$]+|["'][^"']*["']|\[[^\]]*\])\s*:/.exec(code) : null)
      if (char === "{" && !key && !/^[\w$]+$/.test(code)) return item.start
      const found = inside({ start: item.start + (key?.[0].length ?? 0), end: item.end })
      if (found !== undefined) return found
    }
    return undefined
  }
  return isPlain(files, file, at, body, 0) ? undefined : at.start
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
  const { masked } = file
  if (!PLAIN_METHODS.has(method)) return false
  if (MAPPERS.has(method) && !givesData(files, file, argumentsOf(masked, open)[0], body, depth)) return false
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
  const inside = (part: Span) => isPlain(files, file, part, body, depth + 1, known)
  const sides = alternatives(masked, at)
  if (sides.length !== 1) return sides.length > 0 && sides.every(inside)
  at = uncast(masked, at)
  const text = masked.slice(at.start, at.end)
  if (!text || /^(?:async|function|class)(?![\w$])/.test(text)) return false
  if (operatorsAt(masked, at, /=>|(?<![=!<>])=(?!=)/y).length) return false
  const end = Math.min(operandEnd(masked, at.start), at.end)
  const rest = trimmed(masked, { start: end, end: at.end })
  if (/^(?:[!~+-]|(?:typeof|void)(?![\w$]))/.test(text)) return true
  if (/^await(?![\w$])/.test(text)) return !known
  if (rest.start < rest.end)
    return /^(?:[=!]==?|[<>+*/%&|^-]|(?:in|instanceof)(?![\w$]))/.test(masked.slice(rest.start, rest.end))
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
    const env = ENV.exec(text)
    const made = /^new\s+((?:Intl\.)?[\w$]+)\s*(?:<[^()]*>)?\s*\(/.exec(text)
    const name = made?.[1] ?? /^[\w$]+/.exec(text)?.[0]
    if (!name) return false
    if (env) next += env[0].length
    else if (made) {
      if (!PLAIN_CLASSES.has(name)) return false
      next = closing(masked, next + made[0].length - 1) + 1
    } else {
      next += name.length
      const open = callAt(masked, next)
      if (/^(?:true|false|null|undefined|NaN|Infinity)$/.test(name)) return true
      if (open !== -1) {
        if (!isGlobal(file, name, PLAIN_FUNCTIONS) && !givesPlain(files, file, name, body, depth + 1, known))
          return false
        next = closing(masked, open) + 1
      } else if (PLAIN_OBJECTS.has(name)) {
        const method = /^\s*\.\s*([\w$]+)/.exec(masked.slice(next))
        if (!method || method[1] === "fromAsync") return false
        next += method[0].length
        const args = callAt(masked, next)
        if (args !== -1) {
          if (
            /^(?:Array|Object)$/.test(name) &&
            !argumentsOf(masked, args).every((each) => inside(each) || givesData(files, file, each, body, depth))
          )
            return false
          next = closing(masked, args) + 1
        }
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

/** Whether `name` is one of the global `names`, and not one of the file's own. */
const isGlobal = ({ imports, statements }: LoadFile, name: string, names: ReadonlySet<string>): boolean =>
  names.has(name) &&
  !statements.some((entry) => entry.name === name) &&
  !imports.some(({ bindings }) => bindings.some(({ local }) => local === name))

/** Whether what the app's function `name` returns is data. */
function givesPlain(files: AppFiles, file: LoadFile, name: string, body: Span, depth: number, known: boolean): boolean {
  if (depth > DEPTH || callKind(files, file, name, body, depth) !== "sync") return false
  if (
    file.imports.some(
      ({ specifier, bindings }) => specifier === "hamur/app" && bindings.some(({ local }) => local === name),
    )
  )
    return true
  const found = declarationOf(files, file, name, depth)
  if (!found) return false
  const own = functionOf(found.file.masked, found.statement)
  if (!own) return false
  if (own.returns && typePlain(files, found.file, found.file.masked.slice(own.returns.start, own.returns.end), depth))
    return true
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
export function initialOf(masked: string, statement: Span): Span | undefined {
  const found = /^(?:export\s+)?(?:const|let|var)\s+[\w$]+\s*(?::(?:[^=]|=>)+)?=(?![=>])\s*/.exec(
    masked.slice(statement.start, statement.end),
  )
  return found ? { start: statement.start + found[0].length, end: statement.end } : undefined
}

/** The names being looked at: one that is written from itself is what its other values are. */
const looking = new Set<string>()

function isPlainName(
  files: AppFiles,
  file: LoadFile,
  name: string,
  body: Span,
  depth: number,
  known: boolean,
): boolean {
  const key = [file.path, body.start, name, known].join("\0")
  if (looking.has(key)) return true
  looking.add(key)
  try {
    return isPlainLocal(files, file, name, body, depth, known)
  } finally {
    looking.delete(key)
  }
}

function isPlainLocal(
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
  const inside = (start: number) =>
    isPlain(files, file, { start, end: valueEnd(masked, start, body.end) }, body, depth + 1, known)
  const locals = [
    ...text.matchAll(
      new RegExp(
        `(?<![\\w$.])(?:const|let|var)\\s+(?:${own}(?![\\w$])|[{[](?:[^=;]|=(?!\\s*await))*?(?<![\\w$])${own}(?![\\w$])(?:[^=;]|=(?!\\s*await))*?[}\\]])\\s*(?::(?:[^=;]|=>)+)?(=(?![=>])|of(?![\\w$]))\\s*`,
        "g",
      ),
    ),
  ]
  const bare = new RegExp(`(?<![\\w$.])let\\s+${own}\\s*(?::[^=;\\n]+)?(?=[;\\n])`).test(text)
  if (!locals.length && !bare && new RegExp(`(?<![\\w$.])catch\\s*\\(\\s*${own}(?![\\w$])`).test(text)) return true
  if (locals.length || bare) {
    if (
      new RegExp(
        `(?<!(?:const|let|var)\\s*)[{[](?:(?!(?<![\\w$])(?:const|let|var)\\s)[^=;(){}])*(?<![\\w$.])${own}(?![\\w$])[^=;(){}]*[}\\]]\\s*=(?![=>])`,
      ).test(text)
    )
      return false
    const written = text.matchAll(
      new RegExp(
        `(?<!(?:const|let|var)\\s+)(?<![\\w$.])${own}(?:\\s*\\.\\s*[\\w$]+|\\s*\\[[^\\]]*\\])*\\s*(?:\\?\\?|\\|\\||&&)?=(?![=>])\\s*`,
        "g",
      ),
    )
    const given = [
      ...text.matchAll(
        new RegExp(
          `(?<![\\w$.])${own}(?:\\s*\\.\\s*[\\w$]+)*?\\s*\\.\\s*(?:push|unshift|splice|fill|set|add)\\s*\\(|(?<![\\w$.])Object\\s*\\.\\s*(?:assign|defineProperty)\\s*\\((?=\\s*${own}\\s*,)`,
          "g",
        ),
      ),
    ].flatMap((found) => {
      const parts = argumentsOf(masked, body.start + found.index + found[0].length - 1)
      return found[0].startsWith("Object") ? parts.slice(1) : parts
    })
    return (
      [...locals, ...written].every((found) => inside(body.start + found.index + found[0].length)) &&
      given.every((part) => isPlain(files, file, part, body, depth + 1, known))
    )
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
  if (
    found &&
    new RegExp(
      `(?<!(?:const|let|var)\\s+)(?<![\\w$.])${named(found.statement.name!)}\\s*(?:\\?\\?|\\|\\||&&)?=(?![=>])`,
    ).test(found.file.masked)
  )
    return false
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
      /(?<![\w$.])(?:function|const|let|var)\s+$/.test(text.slice(0, index))
    )
      continue
    const made = /(?<![\w$.])new\s+$/.exec(text.slice(0, index))
    if (made) {
      const from = span.start + made.index
      const end = operandEnd(masked, from)
      const open = masked.indexOf("(", start)
      const tail = open === -1 || open >= end ? "" : ownText(masked, closing(masked, open) + 1, end)
      if (!/[(`]/.test(tail) || isPlain(files, file, { start: from, end }, body, depth + 1)) continue
      if (THENS.test(tail)) add(from, false)
      else if (!isDropped(masked, from, span)) add(from, true)
      continue
    }
    const kind = chainKind(files, file, name, start, body, depth)
    if (kind === "sync" || (kind === "unknown" && isDropped(masked, start, span))) continue
    add(start, kind === "unknown")
  }
  for (const { index, 1: method } of text.matchAll(/[)\]"'`]\s*\??\.\s*([\w$]+)\s*(?=\()/g)) {
    const at = span.start + index
    if (found.some(({ start, end }) => at >= start && at < end) || startsChain(masked, at)) continue
    if (
      /^(?:then|catch|finally)$/.test(method!) ||
      !isPlainBefore(files, file, at, method!, masked.indexOf("(", at + 1), body, depth)
    )
      add(opened(masked, at), true)
  }
  for (const { index } of text.matchAll(/[)\]]\s*(?:\?\.\s*)?(?=[(`])/g)) {
    const at = span.start + index
    if (startsChain(masked, at) || found.some(({ start, end }) => at >= start && at < end)) continue
    found.push({ start: opened(masked, at), end: operandEnd(masked, opened(masked, at)), unsure: true })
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
    if (!member || (at > start + name.length && callAt(masked, at) !== -1))
      return /^\s*(?:\?\.\s*)?[(`]/.test(masked.slice(at, end)) && !/^String\s*\.\s*raw/.test(masked.slice(start, end))
        ? "unknown"
        : "sync"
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

/** Whether the file imports in a form that does not say which file: a computed name, a pattern that is no literal, the `src` of a script. */
export function hidesImports(files: AppFiles, path: string, source: string): boolean {
  if (SFC_FILE.test(path) && /<script\b[^>]*\ssrc\s*=/.test(source)) return true
  return (
    codeIn(path, source).some((text) => /(?<![\w$.])import\s*\(\s*(?!["'\s])/.test(mask(text, { jsx: jsxOf(path) }))) ||
    globbedBy(files, path, source) === undefined
  )
}

const GLOB = "import\\s*\\.\\s*meta\\s*\\.\\s*glob"
export const GLOBS = new RegExp(`(?<![\\w$.])${GLOB}(?![\\w$])`, "g")

/** The files the `import.meta.glob` calls of the file take as modules; `undefined` when this fix cannot read one of them. */
export function globbedBy(files: AppFiles, path: string, source: string): string[] | undefined {
  const found = new Set<string>()
  for (const text of codeIn(path, source)) {
    const masked = mask(text, { jsx: jsxOf(path) })
    const calls = findCalls(masked, [GLOB])
    if ([...masked.matchAll(GLOBS)].length !== calls.length) return undefined
    for (const { open } of calls) {
      const [first, options] = argumentsOf(masked, open)
      if (!first) return undefined
      const isList = masked[first.start] === "[" && closing(masked, first.start) === first.end - 1
      const patterns = (isList ? argumentsOf(masked, first.start) : [first]).map(({ start, end }) =>
        /^(["'`])[^"'`{]*\1$/.test(masked.slice(start, end)) ? text.slice(start + 1, end - 1) : undefined,
      )
      const given = options
        ? mask(text, { jsx: jsxOf(path), keepStrings: true }).slice(options.start, options.end)
        : "{}"
      if (!given.startsWith("{") || /\.\.\.|(?<![\w$])exhaustive(?![\w$])/.test(given)) return undefined
      const taken: string[] = []
      const but: Bun.Glob[] = []
      for (const pattern of patterns) {
        const places = pattern === undefined ? [] : files.places(path, pattern.replace(/^!/, ""))
        if (!places.length) return undefined
        if (pattern!.startsWith("!")) but.push(...places.map((place) => new Bun.Glob(place)))
        else taken.push(...places)
      }
      // with a query it takes the text or the address of a file, not its code
      if (/(?<![\w$])query["']?\s*:\s*(["'`])(?!\1)/.test(given)) continue
      for (const file of taken.flatMap((place) => files.matching(place)))
        if (file !== path && !but.some((glob) => glob.match(file))) found.add(file)
    }
  }
  return [...found]
}

const scriptsOf = (source: string): string[] =>
  [...source.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script/g)].map((found) => found[1]!)

const codeIn = (path: string, source: string): string[] =>
  SFC_FILE.test(path) ? scriptsOf(source) : SCRIPT_FILE.test(path) ? [source] : []

/** The values the load gives back: that of its expression, or of each `return` of its own. */
export const resultsOf = ({ masked, load }: LoadFile): Span[] =>
  load!.block ? returnsOf(masked, load!.body).map(({ value }) => value) : [load!.body]

const SFC_FILE = /\.(?:vue|svelte)$/

/** What a file imports, with the specifiers of its `export … from` lines. */
export function specifiersOf(path: string, source: string): string[] {
  if (/\.mdx?$/.test(path))
    return [...source.matchAll(/^\s*(?:import|export)\b[^\n]*?(["'])([^"'\n]+)\1\s*;?\s*$/gm)].map((found) => found[2]!)
  const jsx = jsxOf(path)
  return codeIn(path, source).flatMap((text) => {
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
