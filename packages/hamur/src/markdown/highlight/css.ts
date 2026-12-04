import { isDigit, isLetter, isSpace, Tokens } from "./tokens.ts"

type Statement = "selector" | "declaration" | "at-rule"

const isName = (char: string | undefined): boolean =>
  isLetter(char) || isDigit(char) || char === "-" || char === "_" || (char !== undefined && char.charCodeAt(0) > 127)
const isNameStart = (char: string | undefined, next: string | undefined): boolean =>
  isLetter(char) ||
  char === "_" ||
  (char !== undefined && char.charCodeAt(0) > 127) ||
  (char === "-" && (isLetter(next) || next === "-" || next === "_"))

/** CSS with nesting: each statement is read as a selector, a declaration or an at-rule by the first `{`, `;` or `}` after it. */
export function tokenizeCss(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let i = 0
  let depth = 0
  let statement: Statement | undefined
  let value = false
  let parens = 0
  let bracket = false

  const quoted = (from: number): number => {
    const quote = code[from]
    let at = from + 1
    while (at < length && code[at] !== quote && code[at] !== "\n") at += code[at] === "\\" ? 2 : 1
    return Math.min(code[at] === quote ? at + 1 : at, length)
  }
  const comment = (from: number): number => {
    const close = code.indexOf("*/", from + 2)
    return close === -1 ? length : close + 2
  }
  const kindOf = (from: number): Statement => {
    if (code[from] === "@") return "at-rule"
    let at = from
    while (at < length) {
      const char = code[at]!
      if (char === "{") return "selector"
      if (char === ";" || char === "}") break
      if (char === '"' || char === "'") at = quoted(at)
      else if (char === "/" && code[at + 1] === "*") at = comment(at)
      else at++
    }
    return depth > 0 ? "declaration" : "selector"
  }

  while (i < length) {
    const char = code[i]!
    let at = i + 1
    if (isSpace(char)) {
      while (isSpace(code[at])) at++
      out.push(undefined, code.slice(i, at))
      i = at
      continue
    }
    if (char === "/" && code[i + 1] === "*") {
      at = comment(i)
      out.push("comment", code.slice(i, at))
      i = at
      continue
    }
    if (char === "{" || char === "}" || char === ";") {
      if (char === "{") depth++
      else if (char === "}" && depth > 0) depth--
      out.push("punctuation", char)
      statement = undefined
      value = false
      parens = 0
      bracket = false
      i = at
      continue
    }
    statement ??= kindOf(i)
    if (char === '"' || char === "'") {
      at = quoted(i)
      out.push("string", code.slice(i, at))
    } else if (char === "@" && isNameStart(code[i + 1], code[i + 2])) {
      while (isName(code[at])) at++
      out.push("keyword", code.slice(i, at))
    } else if (char === "!" && statement === "declaration") {
      while (isLetter(code[at])) at++
      out.push("keyword", code.slice(i, at))
    } else if (char === "#" && statement === "declaration" && value) {
      while (isName(code[at])) at++
      out.push("constant", code.slice(i, at))
    } else if ((char === "." || char === "#") && statement === "selector" && isNameStart(code[i + 1], code[i + 2])) {
      while (isName(code[at])) at++
      out.push("attribute", code.slice(i, at))
    } else if (char === ":" && statement === "selector") {
      if (code[at] === ":") at++
      while (isName(code[at])) at++
      out.push("keyword", code.slice(i, at))
    } else if (
      isDigit(char) ||
      (char === "." && isDigit(code[i + 1])) ||
      ((char === "-" || char === "+") &&
        (isDigit(code[i + 1]) || (code[i + 1] === "." && isDigit(code[i + 2]))) &&
        (value || statement !== "declaration"))
    ) {
      if (char === "-" || char === "+") at = i + 1
      else at = i
      while (isDigit(code[at]) || code[at] === ".") at++
      while (isLetter(code[at]) || code[at] === "%") at++
      out.push("number", code.slice(i, at))
    } else if (isNameStart(char, code[i + 1])) {
      while (isName(code[at])) at++
      const name = code.slice(i, at)
      if (code[at] === "(") out.push("function", name)
      else if (name.startsWith("--") && (value || statement === "at-rule")) out.push("variable", name)
      else if (statement === "declaration" && !value) out.push(name.startsWith("--") ? "variable" : "property", name)
      else if (statement === "at-rule" && parens > 0 && code[at] === ":") out.push("property", name)
      else if (statement === "selector") out.push(bracket ? "attribute" : "tag", name)
      else out.push(undefined, name)
    } else if (char === ":" && statement === "declaration" && !value) {
      value = true
      out.push("punctuation", char)
    } else if (char === "(" || char === ")" || char === "[" || char === "]" || char === ",") {
      if (char === "(") parens++
      if (char === ")" && parens > 0) parens--
      if (char === "[" || char === "]") bracket = char === "["
      out.push("punctuation", char)
    } else if ("&>+~*=|^$/:".includes(char)) {
      out.push("operator", char)
    } else {
      out.push(undefined, char)
    }
    i = at
  }
  return out
}
