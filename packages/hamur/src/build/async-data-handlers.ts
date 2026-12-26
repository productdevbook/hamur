import { dirname, join, resolve, sep } from "node:path"
import { shownPath } from "../config/errors.ts"
import { buildLogger } from "../log/index.ts"
import { parseFirst } from "./asset-url.ts"
import { importPath } from "./paths.ts"
import type { HamurContext } from "./context.ts"
import { adapterPackageOf } from "../kit/context.ts"
import {
  applyEdits,
  findCalls,
  mask,
  members,
  parseImports,
  typeArgumentsEnd,
  type Edit,
  type ImportBinding,
  type ImportStatement,
} from "./source-scan.ts"
import type { ChainStep } from "./transform-chain.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

/** The globals a moved handler may name besides its own bindings and the file's imports. */
export const HANDLER_GLOBALS: ReadonlySet<string> = new Set([
  "$fetch",
  "fetch",
  "JSON",
  "Math",
  "Date",
  "Number",
  "String",
  "Object",
  "Array",
  "URL",
  "Promise",
  "encodeURIComponent",
  "console",
])

const UNREADABLE = "its text cannot be read without a parser"
const REGEX = "it uses a regular expression literal"
const DESTRUCTURING = "it uses a destructuring pattern"
const JSX = "it uses JSX"
const uses = (name: string) => `it uses ${JSON.stringify(name)}`

type Kind = "name" | "num" | "str" | "punct"
interface Token {
  kind: Kind
  value: string
  /** A line break comes before the token. */
  nl: boolean
  /** A `)` that closes the head of `if`, `while`, `for` or `with`. */
  control?: boolean
}

const KEYWORDS = new Set([
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "implements",
  "import",
  "in",
  "instanceof",
  "interface",
  "let",
  "new",
  "null",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
])
const REFUSED = new Set([
  "this",
  "super",
  "import",
  "class",
  "enum",
  "interface",
  "implements",
  "package",
  "private",
  "protected",
  "public",
  "static",
  "with",
  "export",
])
const VALUE_KEYWORDS = new Set(["this", "super", "null", "true", "false"])
const STATEMENT_KEYWORDS = new Set([
  "const",
  "let",
  "var",
  "if",
  "for",
  "while",
  "return",
  "throw",
  "try",
  "switch",
  "do",
  "break",
  "continue",
  "debugger",
])
const BLOCK_AFTER = new Set(["else", "try", "finally", "do", "catch"])
const CONTROL = new Set(["if", "while", "for", "with"])
const PUNCTUATORS = [
  ">>>=",
  "...",
  "===",
  "!==",
  "**=",
  "<<=",
  ">>=",
  ">>>",
  "&&=",
  "||=",
  "??=",
  "=>",
  "==",
  "!=",
  "<=",
  ">=",
  "&&",
  "||",
  "??",
  "?.",
  "++",
  "--",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&=",
  "|=",
  "^=",
  "**",
  "<<",
  ">>",
]
const SINGLE = "{}()[];,<>+-*/%&|^!~?:=."
const NUMBER = /(?:0[xXoObB][\da-fA-F_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d[\d_]*)?)n?/y
const OPENERS: Record<string, string> = { "(": ")", "[": "]", "{": "}", "${": "}$" }
const CLOSERS = new Set([")", "]", "}", "}$"])
const TYPE_PUNCT = new Set([
  "<",
  ">",
  ">>",
  ">>>",
  ",",
  ".",
  "[",
  "]",
  "{",
  "}",
  "(",
  ")",
  ":",
  ";",
  "?",
  "|",
  "&",
  "=>",
  "...",
  "-",
])

/** A `/` here starts a regular expression unless the token before ends an expression; when in doubt it is one, and refused. */
function regexAt(prev: Token | undefined): boolean {
  if (!prev) return true
  if (prev.kind === "num" || prev.kind === "str") return false
  if (prev.kind === "name") return KEYWORDS.has(prev.value) && !VALUE_KEYWORDS.has(prev.value)
  if (prev.value === ")") return prev.control === true
  return prev.value !== "]"
}

/** Whether a `<` after this token starts JSX in a `.jsx` or `.tsx` file: anything but a name, a literal, `)` or `]` before it. */
function jsxAt(prev: Token | undefined): boolean {
  if (!prev) return true
  if (prev.kind === "num" || prev.kind === "str") return false
  if (prev.kind === "name") return KEYWORDS.has(prev.value) && !VALUE_KEYWORDS.has(prev.value)
  return prev.value !== ")" && prev.value !== "]"
}

function tokenize(text: string, jsx: boolean): Token[] | string {
  const tokens: Token[] = []
  const templates: number[] = []
  const heads: boolean[] = []
  let braces = 0
  let nl = false
  let i = 0
  const n = text.length
  const push = (kind: Kind, value: string, control?: boolean) => {
    tokens.push({ kind, value, nl, ...(control ? { control } : {}) })
    nl = false
  }
  const template = (): boolean => {
    while (i < n) {
      const c = text[i]
      if (c === "\\") i += 2
      else if (c === "`") {
        push("str", "`")
        i++
        return true
      } else if (c === "$" && text[i + 1] === "{") {
        push("str", "`")
        push("punct", "${")
        i += 2
        templates.push(braces)
        braces = 0
        return true
      } else i++
    }
    return false
  }
  while (i < n) {
    const c = text[i]!
    if (c === "\n" || c === "\r" || c === "\u2028" || c === "\u2029") {
      nl = true
      i++
    } else if (c === " " || c === "\t" || c === "\v" || c === "\f" || c === "\u00a0" || c === "\ufeff") i++
    else if (c === "/" && text[i + 1] === "/") {
      while (i < n && !/[\n\r\u2028\u2029]/.test(text[i]!)) i++
    } else if (c === "/" && text[i + 1] === "*") {
      const end = text.indexOf("*/", i + 2)
      if (end === -1) return UNREADABLE
      if (/[\n\r\u2028\u2029]/.test(text.slice(i, end))) nl = true
      i = end + 2
    } else if (c === '"' || c === "'") {
      i++
      while (i < n && text[i] !== c) {
        if (text[i] === "\n" || text[i] === "\r") return UNREADABLE
        i += text[i] === "\\" ? 2 : 1
      }
      if (i >= n) return UNREADABLE
      i++
      push("str", c)
    } else if (c === "`") {
      i++
      if (!template()) return UNREADABLE
    } else if (c === "}" && templates.length && braces === 0) {
      push("punct", "}$")
      i++
      braces = templates.pop()!
      if (!template()) return UNREADABLE
    } else if (/[A-Za-z_$]/.test(c)) {
      const start = i
      while (i < n && /[\w$]/.test(text[i]!)) i++
      if (i < n && (text[i] === "\\" || text.charCodeAt(i) > 127)) return UNREADABLE
      push("name", text.slice(start, i))
    } else if (/\d/.test(c) || (c === "." && /\d/.test(text[i + 1] ?? ""))) {
      NUMBER.lastIndex = i
      const found = NUMBER.exec(text)!
      i += found[0].length
      if (i < n && /[\w$\\]/.test(text[i]!)) return UNREADABLE
      push("num", found[0])
    } else {
      if (c === "/" && regexAt(tokens.at(-1))) return REGEX
      if (c === "<" && jsx && jsxAt(tokens.at(-1))) return JSX
      let value =
        PUNCTUATORS.find((punctuator) => text.startsWith(punctuator, i)) ?? (SINGLE.includes(c) ? c : undefined)
      if (value === undefined) return UNREADABLE
      if (value === "?." && /\d/.test(text[i + 2] ?? "")) value = "?"
      let control: boolean | undefined
      if (value === "{") braces++
      else if (value === "}") braces--
      else if (value === "(") {
        const prev = tokens.at(-1)
        heads.push(prev?.kind === "name" && CONTROL.has(prev.value))
      } else if (value === ")") control = heads.pop()
      push("punct", value, control)
      i += value.length
    }
  }
  return templates.length ? UNREADABLE : tokens
}

/** Each bracket's partner, both ways; `undefined` when they do not balance. */
function partners(tokens: Token[]): Map<number, number> | undefined {
  const match = new Map<number, number>()
  const open: number[] = []
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!
    if (token.kind !== "punct") continue
    if (token.value in OPENERS) open.push(i)
    else if (CLOSERS.has(token.value)) {
      const at = open.pop()
      if (at === undefined || OPENERS[tokens[at]!.value] !== token.value) return undefined
      match.set(at, i)
      match.set(i, at)
    }
  }
  return open.length ? undefined : match
}

interface Scope {
  parent: Scope | undefined
  names: Set<string>
}

type Role = "root" | "plain" | "params" | "head" | "object" | "block" | "expr"

interface Frame {
  role: Role
  scope: Scope
  ternary: number
  keyNext: boolean
  colon?: "key" | "ternary" | "other"
  /** A `[` that opens an array literal, not an index. */
  literal?: boolean
}

const child = (parent: Scope | undefined, names: string[] = []): Scope => ({ parent, names: new Set(names) })

export interface HandlerScope {
  /** Local names of the file's top-level imports. */
  imports: ReadonlySet<string>
  ts: boolean
  jsx: boolean
}

export type HandlerVerdict =
  { inline: false } | { inline: true; moved: true; free: string[] } | { inline: true; moved: false; reason: string }

const INLINE = /^(?:async(?:\s+|(?=\()))?(?:function(?![\w$])|\(|[A-Za-z_$][\w$]*\s*=>)/

/** What may follow type arguments: nothing that reads as the right side of a comparison. */
const AFTER_TYPE_ARGUMENTS = /^(?:\s*(?:[(),[\].;{|&>:?`]|=>|$)|\s+=(?!=))/

/** Where the argument that starts at `from` ends; `members` also splits at the commas between type arguments. */
function argumentEnd(masked: string, from: number, close: number): number {
  let depth = 0
  for (let i = from; i < close; i++) {
    const c = masked[i]!
    if (c === "(" || c === "[" || c === "{") depth++
    else if (c === ")" || c === "]" || c === "}") depth--
    else if (c === "<" && /[\w$]/.test(masked[i - 1] ?? "")) {
      const end = typeArgumentsEnd(masked, i)
      if (end !== -1 && end <= close && AFTER_TYPE_ARGUMENTS.test(masked.slice(end, close + 1))) i = end - 1
    } else if (c === "," && depth === 0) return i
  }
  return close
}

/**
 * Whether the text of `useAsyncData`'s second argument is an inline function whose every identifier is its
 * own parameter or declaration, an import of the file or a global of the fixed list; `free` lists the imports and globals
 * it names. Without a parser the reading is conservative: whatever it cannot place is a reason to leave the handler.
 */
export function analyzeHandler(text: string, scope: HandlerScope): HandlerVerdict {
  if (!INLINE.test(text)) return { inline: false }
  const tokens = tokenize(text, scope.jsx)
  const refuse = (reason: string): HandlerVerdict => ({ inline: true, moved: false, reason })
  if (typeof tokens === "string") return refuse(tokens)
  const match = partners(tokens)
  if (!match) return refuse(UNREADABLE)
  const head =
    tokens[0]!.value === "async" && tokens.length > 1 && !(tokens[1]!.kind === "punct" && tokens[1]!.value === "=>")
      ? 1
      : 0
  const after = tokens[match.get(head)! + 1]?.value
  if (tokens[head]!.value === "(" && after !== "=>" && after !== ":") return { inline: false }
  const result = walk(tokens, match, scope)
  return typeof result === "string" ? refuse(result) : { inline: true, moved: true, free: result }
}

function walk(tokens: Token[], match: Map<number, number>, scope: HandlerScope): string | string[] {
  const frames: Frame[] = [{ role: "root", scope: child(undefined), ternary: 0, keyNext: false }]
  const refs: Array<{ name: string; scope: Scope }> = []
  const skip = new Set<number>()
  let pendingFunction: Scope | undefined
  let arrowScope: Scope | undefined
  let bodyScope: Scope | undefined
  let lastClosed: Role | undefined

  const is = (i: number, value: string) => tokens[i]?.kind === "punct" && tokens[i]!.value === value
  const isName = (i: number) => tokens[i]?.kind === "name"
  const plainName = (i: number) => isName(i) && !KEYWORDS.has(tokens[i]!.value)
  const declare = (i: number, into: Scope) => {
    skip.add(i)
    into.names.add(tokens[i]!.value)
  }
  const ends = (token: Token | undefined) =>
    !!token &&
    (token.kind === "num" ||
      token.kind === "str" ||
      (token.kind === "name" && (!KEYWORDS.has(token.value) || VALUE_KEYWORDS.has(token.value))) ||
      (token.kind === "punct" && (token.value === ")" || token.value === "]" || token.value === "}")))
  const arrowFollows = (i: number) => (is(i, "(") ? is(match.get(i)! + 1, "=>") : plainName(i) && is(i + 1, "=>"))

  const params = (open: number, close: number, into: Scope): string | undefined => {
    let k = open + 1
    while (k < close) {
      if (is(k, "...")) k++
      if (is(k, "{") || is(k, "[")) return DESTRUCTURING
      if (isName(k) && tokens[k]!.value === "this") return uses("this")
      if (!plainName(k)) return UNREADABLE
      declare(k, into)
      k++
      while (k < close && !is(k, ",")) k = (match.has(k) && tokens[k]!.value in OPENERS ? match.get(k)! : k) + 1
      k++
    }
    return undefined
  }

  const braceRole = (i: number, frame: Frame): Role | undefined => {
    const prev = tokens[i - 1]
    if (!prev) return undefined
    if (prev.kind === "punct") {
      if (prev.value === ")" || prev.value === ";" || prev.value === "}" || prev.value === "=>") return "block"
      if (prev.value === "{") return frame.role === "block" ? "block" : undefined
      if (prev.value === ":") return frame.colon === "other" ? "block" : "object"
      if (prev.value === "]") return undefined
      return "object"
    }
    if (prev.kind === "name") {
      if (BLOCK_AFTER.has(prev.value)) return "block"
      if (tokens[i]!.nl) return undefined
      if (KEYWORDS.has(prev.value) && !VALUE_KEYWORDS.has(prev.value)) return "object"
      if (prev.value === "as" || prev.value === "satisfies" || prev.value === "of") return "object"
    }
    return undefined
  }

  /** The index of the `>` closing TypeScript type arguments that open at `open` and are followed by `(`, or -1. */
  const typeArguments = (open: number): number => {
    let depth = 0
    for (let k = open; k < tokens.length; k++) {
      const token = tokens[k]!
      if (token.kind === "punct") {
        if (!TYPE_PUNCT.has(token.value)) return -1
        if (token.value === "<") depth++
        else if (token.value === ">" || token.value === ">>" || token.value === ">>>") {
          depth -= token.value.length
          if (depth < 0) return -1
          if (depth === 0) return is(k + 1, "(") ? k : -1
        } else if (token.value in OPENERS) {
          k = match.get(k)!
          for (let inner = match.get(k)! + 1; inner < k; inner++)
            if (tokens[inner]!.kind === "punct" && !TYPE_PUNCT.has(tokens[inner]!.value)) return -1
        }
      }
    }
    return -1
  }

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!
    const prev = tokens[i - 1]
    while (frames.at(-1)!.role === "expr") {
      const stop =
        token.kind === "punct" &&
        (CLOSERS.has(token.value) ||
          token.value === "," ||
          token.value === ";" ||
          token.value === ":" ||
          token.value === "?")
      const statement =
        token.nl &&
        ends(prev) &&
        (token.kind === "punct"
          ? ["(", "[", "{", "!", "~", "++", "--", "..."].includes(token.value)
          : !["in", "instanceof", "as", "satisfies"].includes(token.value))
      if (!stop && !statement) break
      frames.pop()
    }
    const frame = frames.at(-1)!
    const atKey = frame.role === "object" && frame.keyNext
    if (frame.role === "object") frame.keyNext = false

    if (token.kind === "punct") {
      const value = token.value
      if (value === "(") {
        let role: Role = "plain"
        let own = frame.scope
        const close = match.get(i)!
        if (pendingFunction) {
          role = "params"
          own = pendingFunction
          pendingFunction = undefined
        } else if (is(close + 1, "=>")) {
          role = "params"
          own = child(frame.scope)
        } else if (
          prev?.kind === "name" &&
          (prev.value === "for" || prev.value === "catch" || (prev.value === "await" && tokens[i - 2]?.value === "for"))
        ) {
          role = "head"
          own = child(frame.scope)
        }
        if (role === "params" || (role === "head" && prev?.value === "catch")) {
          const failed = params(i, close, own)
          if (failed) return failed
        }
        frames.push({ role, scope: own, ternary: 0, keyNext: false })
      } else if (value === "[" || value === "${") {
        if (atKey) return UNREADABLE
        frames.push({
          role: "plain",
          scope: frame.scope,
          ternary: 0,
          keyNext: false,
          literal: value === "[" && !ends(prev),
        })
      } else if (value === "{") {
        let role: Role | undefined
        let parent = frame.scope
        if (bodyScope && (is(i - 1, ")") || is(i - 1, "=>"))) {
          role = "block"
          parent = bodyScope
        } else role = braceRole(i, frame)
        bodyScope = undefined
        if (!role) return UNREADABLE
        frames.push({
          role,
          scope: role === "block" ? child(parent) : frame.scope,
          ternary: 0,
          keyNext: role === "object",
        })
      } else if (CLOSERS.has(value)) {
        const closed = frames.pop()!
        if (closed.role === "root" || closed.role === "expr") return UNREADABLE
        lastClosed = closed.role
        bodyScope = undefined
        const after = tokens[i + 1]
        const pattern =
          after &&
          ((after.kind === "punct" && after.value === "=") ||
            (after.kind === "name" && (after.value === "of" || after.value === "in")))
        if (pattern && ((closed.role === "object" && value === "}") || (closed.literal && value === "]")))
          return DESTRUCTURING
        if (value === ")" && closed.role === "params") {
          if (is(i + 1, "=>")) arrowScope = closed.scope
          else if (is(i + 1, "{") && !tokens[i + 1]!.nl) bodyScope = closed.scope
          else return UNREADABLE
        } else if (value === ")" && closed.role === "head") {
          if (!is(i + 1, "{")) return UNREADABLE
          bodyScope = closed.scope
        }
      } else if (value === "=>") {
        const own = arrowScope
        arrowScope = undefined
        if (!own) return UNREADABLE
        if (is(i + 1, "{")) bodyScope = own
        else frames.push({ role: "expr", scope: own, ternary: 0, keyNext: false })
      } else if (value === ",") {
        if (frame.role === "object") frame.keyNext = true
      } else if (value === "?") frame.ternary++
      else if (value === ":") {
        if (frame.role === "object" && frame.ternary === 0) frame.colon = "key"
        else if (frame.ternary > 0) {
          frame.ternary--
          frame.colon = "ternary"
        } else frame.colon = "other"
      } else if (value === ";") {
        if (frame.role === "object") return UNREADABLE
      } else if (value === "." || value === "?.") {
        if (isName(i + 1)) skip.add(i + 1)
      } else if (value === "<" && scope.ts && prev?.kind === "name" && !KEYWORDS.has(prev.value)) {
        const end = typeArguments(i)
        if (end !== -1) i = end
      }
      continue
    }

    if (token.kind !== "name") {
      if (atKey && !is(i + 1, ":")) return UNREADABLE
      continue
    }

    const name = token.value
    if (skip.has(i)) continue
    if (atKey) {
      const next = tokens[i + 1]
      if (
        (name === "get" || name === "set" || name === "async") &&
        next &&
        !next.nl &&
        (next.kind === "name" || next.kind === "str" || next.kind === "num")
      ) {
        frame.keyNext = true
        continue
      }
      if (is(i + 1, ":")) continue
      if (is(i + 1, "(")) {
        const close = match.get(i + 1)!
        if (KEYWORDS.has(name) || !is(close + 1, "{") || tokens[close + 1]!.nl) return UNREADABLE
        pendingFunction = child(frame.scope)
        continue
      }
      if (is(i + 1, ",") || is(i + 1, "}")) {
        if (KEYWORDS.has(name)) return UNREADABLE
        refs.push({ name, scope: frame.scope })
        continue
      }
      if (is(i + 1, "=")) return DESTRUCTURING
      return UNREADABLE
    }
    if (frame.role === "object" && STATEMENT_KEYWORDS.has(name)) return UNREADABLE
    if (REFUSED.has(name)) return uses(name)
    if (name === "const" && prev?.value === "as") continue
    if (name === "const" || name === "let" || name === "var") {
      if (frame.role !== "block" && frame.role !== "head") return UNREADABLE
      if (is(i + 1, "{") || is(i + 1, "[")) return DESTRUCTURING
      if (!plainName(i + 1)) return UNREADABLE
      declare(i + 1, frame.scope)
      continue
    }
    if (name === "function") {
      let k = i + 1
      if (is(k, "*")) k++
      const statement =
        frame.role === "block" && (is(i - 1, ";") || is(i - 1, "{") || (is(i - 1, "}") && lastClosed === "block"))
      const own = child(frame.scope)
      if (plainName(k)) {
        declare(k, statement ? frame.scope : own)
        k++
      }
      if (!is(k, "(")) return UNREADABLE
      pendingFunction = own
      continue
    }
    if (name === "async" && !tokens[i + 1]?.nl && (arrowFollows(i + 1) || tokens[i + 1]?.value === "function")) continue
    if (name === "of" && frame.role === "head" && ends(prev)) continue
    if ((name === "as" || name === "satisfies") && scope.ts && ends(prev) && !token.nl) continue
    if (!KEYWORDS.has(name) && is(i + 1, "=>")) {
      if (is(i - 1, ":") && frame.colon === "other") return UNREADABLE
      skip.add(i)
      arrowScope = child(frame.scope, [name])
      continue
    }
    if (KEYWORDS.has(name)) continue
    refs.push({ name, scope: frame.scope })
  }

  const free = new Set<string>()
  for (const { name, scope: at } of refs) {
    let bound = false
    for (let own: Scope | undefined = at; own && !bound; own = own.parent) bound = own.names.has(name)
    if (bound) continue
    if (!scope.imports.has(name) && !HANDLER_GLOBALS.has(name)) return uses(name)
    free.add(name)
  }
  return [...free]
}

const escape = (name: string) => name.replace(/[$.*+?^{}()|[\]\\]/g, "\\$&")

/**
 * Whether `name` may be bound somewhere in the file outside `excluded` (the imports and the handler), which would shadow the
 * import or global the handler names: every occurrence counts but a property, a call, a member read and a tagged template
 * of a name nothing declares on that spot.
 */
export function maybeShadowed(
  masked: string,
  name: string,
  excluded: ReadonlyArray<{ start: number; end: number }>,
): boolean {
  for (const found of masked.matchAll(new RegExp(`(?<![\\w$])${escape(name)}(?![\\w$])`, "g"))) {
    if (excluded.some((range) => found.index >= range.start && found.index < range.end)) continue
    const before = masked.slice(Math.max(0, found.index - 40), found.index).trimEnd()
    if (/(?:^|[^.])\.$/.test(before) || before.endsWith("?.")) continue
    const declared = /(?:^|[^\w$])(?:const|let|var|function|class)\s*\*?$/.test(before)
    const after = masked.slice(found.index + name.length, found.index + name.length + 4).trimStart()
    if (!declared && /^(?:\(|\.(?!\.)|\?\.|<|`)/.test(after)) continue
    return true
  }
  return false
}

/** The bindings of an import, those of `import type` too. */
function bindingsOf(statement: ImportStatement, code: string): ImportBinding[] {
  if (!statement.typeOnly) return statement.bindings
  if (!statement.clause) return []
  const synthetic = `import ${code.slice(statement.clause.start, statement.clause.end).replace(/^\s*type\s+/, "")} from "./x";`
  return (parseImports(synthetic, mask(synthetic, { jsx: false }))[0]?.bindings ?? []).map((binding) => ({
    ...binding,
    typeOnly: true,
  }))
}

function specifierFor(specifier: string, file: string, chunk: string): string {
  if (!specifier.startsWith("./") && !specifier.startsWith("../")) return specifier
  const query = specifier.indexOf("?")
  return query === -1
    ? importPath(chunk, resolve(dirname(file), specifier))
    : `${importPath(chunk, resolve(dirname(file), specifier.slice(0, query)))}${specifier.slice(query)}`
}

/** The import statements of `names`, in the file's order, relative specifiers rewritten from `chunk` and attributes kept. */
function importsOf(
  names: ReadonlySet<string>,
  statements: ImportStatement[],
  code: string,
  file: string,
  chunk: string,
): string[] {
  const lines: string[] = []
  for (const statement of statements) {
    const used = bindingsOf(statement, code).filter((binding) => names.has(binding.local))
    if (!used.length) continue
    const text = code.slice(statement.start, statement.end)
    const tail = text.slice(text.lastIndexOf(statement.specifier) + statement.specifier.length + 1)
    const attributes = /^\s*((?:with|assert)\s*\{[^}]*\})/.exec(tail)?.[1]
    const from = ` from ${JSON.stringify(specifierFor(statement.specifier, file, chunk))}${attributes ? ` ${attributes}` : ""};`
    const type = statement.typeOnly ? "type " : ""
    const namespace = used.find((binding) => binding.kind === "namespace")
    const head = used.find((binding) => binding.kind === "default")
    const named = used.filter((binding) => binding.kind === "named").map((binding) => binding.text)
    if (namespace) lines.push(`import ${type}* as ${namespace.local}${from}`)
    if (head || named.length)
      lines.push(
        `import ${type}${[...(head ? [head.local] : []), ...(named.length ? [`{ ${named.join(", ")} }`] : [])].join(", ")}${from}`,
      )
  }
  return lines
}

export interface ExtractOptions {
  /** The module's file, which relative imports are resolved from. */
  file: string
  /** The file as a log line names it. */
  shown: string
  loader: "js" | "jsx" | "ts" | "tsx"
  /** The adapter module whose `useAsyncData` is read. */
  adapter: string
  /** The file a handler's chunk is written to, from the hash of its source. */
  chunkFile: (hash: string) => string
}

export interface Extracted {
  code: string
  chunks: Array<{ file: string; source: string }>
  /** One log line per handler left in place. */
  refused: string[]
}

/**
 * Moves the inline handler of each `useAsyncData("<key>", handler, …)` of the adapter into a module of its own,
 * which the call imports when the handler runs; the key and the options stay as written. `undefined` when the module calls
 * no `useAsyncData` of the adapter.
 */
export function extractAsyncDataHandlers(code: string, options: ExtractOptions): Extracted | undefined {
  if (!code.includes("useAsyncData")) return undefined
  const masked = mask(code, { jsx: options.loader !== "ts" })
  const statements = parseImports(code, masked)
  const imports = new Set<string>()
  const callees: string[] = []
  for (const statement of statements) {
    for (const binding of bindingsOf(statement, code)) {
      imports.add(binding.local)
      if (binding.typeOnly || statement.specifier !== options.adapter) continue
      if (binding.kind === "named" && binding.imported === "useAsyncData") callees.push(escape(binding.local))
      else if (binding.kind === "namespace") callees.push(`${escape(binding.local)}\\s*\\.\\s*useAsyncData`)
    }
  }
  if (!callees.length) return undefined
  const scope: HandlerScope = {
    imports,
    ts: options.loader === "ts" || options.loader === "tsx",
    jsx: options.loader === "jsx" || options.loader === "tsx",
  }
  const edits: Edit[] = []
  const chunks: Extracted["chunks"] = []
  const refused: string[] = []
  for (const call of findCalls(masked, callees)) {
    const args = members(masked, call.open, call.close)
    if (args.length < 2) continue
    const trimmed = (part: { start: number; end: number }) => {
      const raw = code.slice(part.start, part.end)
      const start = part.start + raw.length - raw.trimStart().length
      return { start, end: start + raw.trim().length }
    }
    const first = trimmed(args[0]!)
    const key = parseFirst(code.slice(first.start, first.end), masked.slice(first.start, first.end))
    if (!key || key.quasis.length !== 1) continue
    const range = trimmed({ start: args[1]!.start, end: argumentEnd(masked, args[1]!.start, call.close) })
    const text = code.slice(range.start, range.end)
    const verdict = analyzeHandler(text, scope)
    if (!verdict.inline) continue
    const line = (reason: string) =>
      `${options.shown}: ${diagnostic("HAMUR_W1216", diagnostic("HAMUR_W1216", { key: JSON.stringify(key.quasis[0]), reason }))}`
    if (!verdict.moved) {
      refused.push(line(verdict.reason))
      continue
    }
    const excluded = [...statements, range]
    const shadowed = verdict.free.find((name) => maybeShadowed(masked, name, excluded))
    if (shadowed) {
      refused.push(line(uses(shadowed)))
      continue
    }
    const source = [
      ...importsOf(new Set(verdict.free), statements, code, options.file, options.chunkFile("_")),
      `export default ${text};`,
      "",
    ].join("\n")
    const file = options.chunkFile(
      new Bun.CryptoHasher("sha256").update(`${options.shown}\0${source}`).digest("hex").slice(0, 16),
    )
    chunks.push({ file, source })
    edits.push({
      start: range.start,
      end: range.end,
      text: `(...args) => import(${JSON.stringify(importPath(options.file, file))}).then((m) => m.default(...args))`,
    })
  }
  return { code: edits.length ? applyEdits(code, edits) : code, chunks, refused }
}

const SCRIPT = /\.[cm]?[jt]sx?$/
const COMPILED = /\.(?:[cm]?[jt]sx?|vue|svelte)$/
const EXTENSIONS: Record<string, ExtractOptions["loader"]> = { js: "js", jsx: "jsx", ts: "ts", tsx: "tsx" }

/** Where the build writes the handlers' modules. */
export const asyncDataDir = (hamur: HamurContext): string => join(hamur.options.buildDir, "async-data")

/** `hamur:async-data-handlers`, in the client build of the static preset under `build.extractAsyncDataHandlers`. */
export function asyncDataHandlerStep(hamur: HamurContext): ChainStep {
  const dir = asyncDataDir(hamur)
  const logged = new Set<string>()
  const adapter = adapterPackageOf(hamur)
  return {
    name: "hamur:async-data-handlers",
    files: SCRIPT,
    code: /\buseAsyncData\b/,
    sees: (path, namespace, loaded) =>
      namespace === "file" &&
      (loaded ? COMPILED : SCRIPT).test(path) &&
      !path.includes(`${sep}node_modules${sep}`) &&
      !path.startsWith(`${dir}${sep}`),
    async transform(code, { path, loader, rootDir }) {
      const language = EXTENSIONS[loader]
      if (!language || adapter === undefined) return undefined
      const result = extractAsyncDataHandlers(code, {
        file: path,
        shown: shownPath(rootDir, path),
        loader: language,
        adapter,
        chunkFile: (hash) => join(dir, `${hash}.${language}`),
      })
      if (!result) return undefined
      for (const line of result.refused) {
        if (logged.has(line)) continue
        logged.add(line)
        buildLogger("hamur").warn(line)
      }
      for (const chunk of result.chunks) await Bun.write(chunk.file, chunk.source)
      return result.code === code ? undefined : result.code
    },
  }
}
