import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E2467 } from "./diagnostics/server/HAMUR_E2467.ts"
import { HAMUR_E2468 } from "./diagnostics/server/HAMUR_E2468.ts"

const KEYWORD_LIST =
  "arguments async await break case catch class const continue debugger default delete do else enum export extends false finally for from function get if import in instanceof let new null of return set static super switch this throw true try typeof var void while with yield"
const BEFORE_EXPRESSION_LIST = "return typeof case do else in of new delete void throw instanceof yield await"
const STATEMENT_LIST = "var let const return if for while function class throw try switch do break continue"
/** The globals a page script can read: ECMAScript's, the Web platform's and a browser window's; a server runtime's own (`process`, `Bun`, `Buffer`) are not among them. */
const PAGE_GLOBAL_LIST =
  "globalThis undefined NaN Infinity eval isFinite isNaN parseFloat parseInt decodeURI decodeURIComponent encodeURI encodeURIComponent escape unescape " +
  "Object Function Array Number Boolean String Symbol BigInt Math JSON Date RegExp Error AggregateError EvalError RangeError ReferenceError SyntaxError TypeError URIError " +
  "Promise Proxy Reflect Map Set WeakMap WeakSet WeakRef FinalizationRegistry ArrayBuffer SharedArrayBuffer DataView Atomics Intl Iterator " +
  "Int8Array Uint8Array Uint8ClampedArray Int16Array Uint16Array Int32Array Uint32Array Float32Array Float64Array BigInt64Array BigUint64Array " +
  "console setTimeout clearTimeout setInterval clearInterval queueMicrotask structuredClone atob btoa fetch Request Response Headers FormData " +
  "URL URLSearchParams AbortController AbortSignal Blob File TextEncoder TextDecoder Event CustomEvent EventTarget crypto performance navigator " +
  "window document localStorage sessionStorage matchMedia getComputedStyle requestAnimationFrame cancelAnimationFrame requestIdleCallback cancelIdleCallback " +
  "location history screen innerWidth innerHeight outerWidth outerHeight devicePixelRatio scrollX scrollY pageXOffset pageYOffset scrollTo scrollBy " +
  "getSelection alert confirm prompt open parent top frames opener self customElements CSS Element HTMLElement SVGElement Node Document DocumentFragment " +
  "Text Comment MutationObserver IntersectionObserver ResizeObserver Image Audio Option visualViewport indexedDB caches"

let words:
  { keywords: Set<string>; beforeExpression: Set<string>; statement: Set<string>; page: Set<string> } | undefined
const wordsOf = () =>
  (words ??= {
    keywords: new Set(KEYWORD_LIST.split(" ")),
    beforeExpression: new Set(BEFORE_EXPRESSION_LIST.split(" ")),
    statement: new Set(STATEMENT_LIST.split(" ")),
    page: new Set(PAGE_GLOBAL_LIST.split(" ")),
  })

type Token = { kind: "name" | "punct" | "literal"; value: string }

const ID_START = /[\p{ID_Start}$_]/u
const ID_PART = /[\p{ID_Continue}$\u200c\u200d]/u

function tokenize(source: string): Token[] {
  const tokens: Token[] = []
  const braces: string[] = []
  let i = 0
  const regexAllowed = () => {
    const last = tokens.at(-1)
    if (!last) return true
    if (last.kind === "literal") return false
    if (last.kind === "name") return wordsOf().beforeExpression.has(last.value)
    return last.value !== ")" && last.value !== "]" && last.value !== "}"
  }
  const template = () => {
    while (i < source.length) {
      const c = source[i]!
      if (c === "\\") i += 2
      else if (c === "`") {
        i++
        tokens.push({ kind: "literal", value: "`" })
        return
      } else if (c === "$" && source[i + 1] === "{") {
        i += 2
        braces.push("${")
        tokens.push({ kind: "punct", value: "(" })
        return
      } else i++
    }
  }
  while (i < source.length) {
    const c = source[i]!
    if (/\s/.test(c)) i++
    else if (c === "/" && source[i + 1] === "/") {
      const end = source.indexOf("\n", i)
      i = end === -1 ? source.length : end
    } else if (c === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2)
      i = end === -1 ? source.length : end + 2
    } else if (c === '"' || c === "'") {
      i++
      while (i < source.length && source[i] !== c) i += source[i] === "\\" ? 2 : 1
      i++
      tokens.push({ kind: "literal", value: c })
    } else if (c === "`") {
      i++
      template()
    } else if (ID_START.test(c) || c === "\\") {
      let end = i + 1
      while (end < source.length && (ID_PART.test(source[end]!) || source[end] === "\\")) end++
      tokens.push({ kind: "name", value: source.slice(i, end) })
      i = end
    } else if (/\d/.test(c) || (c === "." && /\d/.test(source[i + 1] ?? ""))) {
      let end = i + 1
      while (end < source.length && /[\w.]/.test(source[end]!))
        end += /[eE]/.test(source[end]!) && /[+-]/.test(source[end + 1] ?? "") ? 2 : 1
      tokens.push({ kind: "literal", value: "0" })
      i = end
    } else if (c === "/" && regexAllowed()) {
      let inClass = false
      i++
      while (i < source.length && (source[i] !== "/" || inClass)) {
        if (source[i] === "\\") i++
        else if (source[i] === "[") inClass = true
        else if (source[i] === "]") inClass = false
        i++
      }
      i++
      while (i < source.length && /[a-z]/i.test(source[i]!)) i++
      tokens.push({ kind: "literal", value: "/" })
    } else if (c === "{") {
      braces.push("{")
      tokens.push({ kind: "punct", value: "{" })
      i++
    } else if (c === "}") {
      i++
      if (braces.pop() === "${") {
        tokens.push({ kind: "punct", value: ")" })
        template()
      } else tokens.push({ kind: "punct", value: "}" })
    } else {
      const long = ["...", "?.", "=>"].find(
        (op) => source.startsWith(op, i) && !(op === "?." && /\d/.test(source[i + 2] ?? "")),
      )
      tokens.push({ kind: "punct", value: long ?? c })
      i += long?.length ?? 1
    }
  }
  return tokens
}

const OPEN: Record<string, string> = { "(": ")", "[": "]", "{": "}" }

function matching(tokens: Token[]): Map<number, number> {
  const pairs = new Map<number, number>()
  const stack: number[] = []
  for (const [index, token] of tokens.entries()) {
    if (token.kind !== "punct") continue
    if (token.value in OPEN) stack.push(index)
    else if (token.value === ")" || token.value === "]" || token.value === "}") {
      const open = stack.pop()
      if (open === undefined) continue
      pairs.set(open, index)
      pairs.set(index, open)
    }
  }
  return pairs
}

const isPunct = (token: Token | undefined, value: string) => token?.kind === "punct" && token.value === value

/** The binding names of a parameter list or pattern from `from` to `to` (exclusive); names of default values are left as reads. */
function bindPattern(tokens: Token[], from: number, to: number, bound: Set<number>, declared: Set<string>): void {
  let depth = 0
  let defaultAt = -1
  for (let k = from; k < to; k++) {
    const token = tokens[k]!
    if (token.kind === "punct") {
      if (token.value in OPEN) depth++
      else if (token.value === ")" || token.value === "]" || token.value === "}") {
        depth--
        if (defaultAt > depth) defaultAt = -1
      } else if (token.value === "=" && defaultAt === -1) defaultAt = depth
      else if (token.value === "," && defaultAt === depth) defaultAt = -1
      continue
    }
    if (token.kind !== "name" || defaultAt !== -1 || isPunct(tokens[k + 1], ":") || isPunct(tokens[k - 1], "."))
      continue
    bound.add(k)
    declared.add(token.value)
  }
}

/** The bindings after `var`, `let` or `const` at `at`: each name or pattern, up to the end of the declaration list. */
function bindDeclaration(
  tokens: Token[],
  at: number,
  pairs: Map<number, number>,
  bound: Set<number>,
  declared: Set<string>,
): void {
  let k = at + 1
  while (k < tokens.length) {
    const token = tokens[k]!
    if (token.kind === "name") {
      bound.add(k)
      declared.add(token.value)
      k++
    } else if (isPunct(token, "{") || isPunct(token, "[")) {
      const close = pairs.get(k) ?? tokens.length
      bindPattern(tokens, k + 1, close, bound, declared)
      k = close + 1
    } else return
    let depth = 0
    for (; k < tokens.length; k++) {
      const next = tokens[k]!
      if (next.kind === "punct" && next.value in OPEN) depth++
      else if (next.kind === "punct" && (next.value === ")" || next.value === "]" || next.value === "}")) {
        if (--depth < 0) return
      } else if (depth === 0 && (isPunct(next, ";") || (next.kind === "name" && wordsOf().statement.has(next.value))))
        return
      else if (depth === 0 && isPunct(next, ",")) break
    }
    k++
  }
}

/** The names `source` reads that it neither declares nor finds among the globals of a browser page, in order of first read. */
export function freeNames(source: string, globals: (name: string) => boolean = isGlobal): string[] {
  const keywords = wordsOf().keywords
  const tokens = tokenize(source)
  const pairs = matching(tokens)
  const bound = new Set<number>()
  const declared = new Set<string>()
  for (const [k, token] of tokens.entries()) {
    if (token.kind === "name") {
      if (token.value === "var" || token.value === "let" || token.value === "const")
        bindDeclaration(tokens, k, pairs, bound, declared)
      else if ((token.value === "function" || token.value === "class") && tokens[k + 1]?.kind === "name") {
        bound.add(k + 1)
        declared.add(tokens[k + 1]!.value)
      } else if (isPunct(tokens[k + 1], "=>")) {
        bound.add(k)
        declared.add(token.value)
      }
      continue
    }
    if (!isPunct(token, "(")) continue
    const close = pairs.get(k)
    if (close === undefined) continue
    const before = tokens[k - 1]
    const params =
      isPunct(tokens[close + 1], "=>") ||
      (before?.kind === "name" && (before.value === "function" || before.value === "catch")) ||
      (tokens[k - 2]?.kind === "name" && tokens[k - 2]!.value === "function") ||
      (before?.kind === "name" && !keywords.has(before.value) && isPunct(tokens[close + 1], "{"))
    if (params) bindPattern(tokens, k + 1, close, bound, declared)
  }
  const free: string[] = []
  for (const [k, token] of tokens.entries()) {
    if (token.kind !== "name" || bound.has(k) || keywords.has(token.value) || declared.has(token.value)) continue
    const before = tokens[k - 1]
    if (isPunct(before, ".") || isPunct(before, "?.")) continue
    if (isPunct(tokens[k + 1], ":") && (isPunct(before, "{") || isPunct(before, ","))) continue
    if (isPunct(tokens[k + 1], "(") && isPunct(tokens[(pairs.get(k + 1) ?? -2) + 1], "{")) continue
    if (globals(token.value) || free.includes(token.value)) continue
    free.push(token.value)
  }
  return free
}

function isGlobal(name: string): boolean {
  return wordsOf().page.has(name) || /^(?:HTML|SVG|MathML)\w*Element$/.test(name)
}

/** The source of `fn` as an expression a standalone script can call; a method's `run(el) {}` becomes `function run(el) {}`. */
export function functionSource(fn: (...args: never[]) => unknown): string {
  const source = Function.prototype.toString.call(fn).trim()
  return /^(?:async\s+)?(?:function\b|\(|[\p{ID_Start}$_][\p{ID_Continue}$]*\s*=>)/u.test(source)
    ? source
    : source.replace(/^(async\s+)?/, (async) => `${async}function `)
}

/** Dev only: a function that reads a variable from its closure throws, since its script runs before hydration with nothing but the page's globals. */
export function checkStandalone(source: string, subject: string): void {
  if (/\{\s*\[native code\]\s*\}$/.test(source)) throw new DiagnosticError(HAMUR_E2467, { subject })
  const [name] = freeNames(source)
  if (name !== undefined) throw new DiagnosticError(HAMUR_E2468, { subject, name: JSON.stringify(name) })
}
