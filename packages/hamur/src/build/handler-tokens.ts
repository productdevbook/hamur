export const UNREADABLE = "its text cannot be read without a parser"
const REGEX = "it uses a regular expression literal"
const JSX = "it uses JSX"
type Kind = "name" | "num" | "str" | "punct"
export interface Token {
  raw?: string
  kind: Kind
  value: string
  /** A line break comes before the token. */
  nl: boolean
  /** A `)` that closes the head of `if`, `while`, `for` or `with`. */
  control?: boolean
}

export const KEYWORDS = new Set([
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
export const VALUE_KEYWORDS = new Set(["this", "super", "null", "true", "false"])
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

export function tokenize(text: string, jsx: boolean): Token[] | string {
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
      const start = i++
      while (i < n && text[i] !== c) {
        if (text[i] === "\n" || text[i] === "\r") return UNREADABLE
        i += text[i] === "\\" ? 2 : 1
      }
      if (i >= n) return UNREADABLE
      i++
      push("str", c)
      tokens.at(-1)!.raw = text.slice(start + 1, i - 1)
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
