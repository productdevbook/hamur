type TokenType = "name" | "punct" | "string" | "template" | "regex" | "number"

export interface Token {
  type: TokenType
  value: string
  /** A line break comes between this token and the previous one. */
  nl: boolean
  /** Offset in the code where the token starts (for a template part, its first character after the backtick or `}`). */
  start: number
}

const KEYWORDS = new Set(
  "break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof new return super switch this throw try typeof var void while with yield let static enum await implements package protected interface private public null true false async of get set as from".split(
    " ",
  ),
)
const REGEX_AFTER = new Set([
  "return",
  "typeof",
  "instanceof",
  "in",
  "of",
  "new",
  "delete",
  "void",
  "throw",
  "case",
  "do",
  "else",
  "yield",
  "await",
])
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

const isIdStart = (c: string) => /[A-Za-z_$\u0080-￿]/.test(c)
const isIdPart = (c: string) => /[\w$\u0080-￿]/.test(c)

function regexAllowed(prev: Token | undefined, nl: boolean): boolean {
  if (!prev) return true
  if (prev.type === "name") return KEYWORDS.has(prev.value) && REGEX_AFTER.has(prev.value)
  if (prev.type !== "punct") return false
  if (prev.value === ")" || prev.value === "]") return false
  if (prev.value === "}") return nl
  return true
}

/** Tokenizes JavaScript: strings, template literals (their `${}` parts as tokens), comments, regex literals, names and punctuators. */
export function tokenize(code: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  let nl = false
  const braces: number[] = []
  let depth = 0
  const push = (type: TokenType, value: string, start: number) => {
    tokens.push({ type, value, nl, start })
    nl = false
  }

  function template(): void {
    const start = i
    let text = ""
    while (i < code.length) {
      const c = code[i]!
      if (c === "\\") {
        text += code.slice(i, i + 2)
        i += 2
      } else if (c === "`") {
        i++
        push("template", text, start)
        return
      } else if (c === "$" && code[i + 1] === "{") {
        push("punct", "${", i)
        i += 2
        braces.push(depth)
        depth++
        return
      } else {
        text += c
        i++
      }
    }
    push("template", text, start)
  }

  while (i < code.length) {
    const c = code[i]!
    if (c === "\n" || c === "\r" || c === " " || c === " ") {
      nl = true
      i++
    } else if (/\s/.test(c)) {
      i++
    } else if (c === "/" && code[i + 1] === "/") {
      while (i < code.length && code[i] !== "\n") i++
    } else if (c === "/" && code[i + 1] === "*") {
      const end = code.indexOf("*/", i + 2)
      const stop = end === -1 ? code.length : end + 2
      if (code.slice(i, stop).includes("\n")) nl = true
      i = stop
    } else if (c === "'" || c === '"') {
      let j = i + 1
      while (j < code.length && code[j] !== c && code[j] !== "\n") j += code[j] === "\\" ? 2 : 1
      push("string", code.slice(i + 1, j), i)
      i = j + 1
    } else if (c === "`") {
      i++
      template()
    } else if (c === "}" && braces.length && braces[braces.length - 1] === depth - 1) {
      braces.pop()
      depth--
      push("punct", "}", i)
      i++
      template()
    } else if (c === "/" && regexAllowed(tokens[tokens.length - 1], nl)) {
      let j = i + 1
      let inClass = false
      while (j < code.length && code[j] !== "\n") {
        const r = code[j]!
        if (r === "\\") j++
        else if (r === "[") inClass = true
        else if (r === "]") inClass = false
        else if (r === "/" && !inClass) break
        j++
      }
      j++
      while (j < code.length && isIdPart(code[j]!)) j++
      push("regex", code.slice(i, j), i)
      i = j
    } else if (/[0-9]/.test(c) || (c === "." && /[0-9]/.test(code[i + 1] ?? ""))) {
      let j = i + 1
      while (
        j < code.length &&
        (/[\w.]/.test(code[j]!) ||
          ((code[j] === "+" || code[j] === "-") && /[eE]/.test(code[j - 1]!) && !/^0[xX]/.test(code.slice(i, j))))
      )
        j++
      push("number", code.slice(i, j), i)
      i = j
    } else if (isIdStart(c) || c === "#" || c === "\\") {
      let j = i + 1
      while (j < code.length && (isIdPart(code[j]!) || code[j] === "\\")) j++
      push("name", code.slice(i, j), i)
      i = j
    } else {
      const op = PUNCTUATORS.find((p) => code.startsWith(p, i) && !(p === "?." && /[0-9]/.test(code[i + 2] ?? "")))
      const value = op ?? c
      if (value === "{" || value === "(" || value === "[") depth++
      else if (value === "}" || value === ")" || value === "]") depth--
      push("punct", value, i)
      i += value.length
    }
  }
  return tokens
}
