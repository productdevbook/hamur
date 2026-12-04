import { isDigit, isLetter, isSpace, Tokens } from "./tokens.ts"

const KEYWORDS = new Set([
  "query",
  "mutation",
  "subscription",
  "fragment",
  "on",
  "type",
  "interface",
  "union",
  "enum",
  "input",
  "scalar",
  "schema",
  "extend",
  "directive",
  "implements",
  "repeatable",
])
const NAMING = new Set(["query", "mutation", "subscription", "fragment"])
const TYPE_AFTER = new Set([":", "[", "|", "&", "="])
const DECLARING = new Set(["type", "interface", "union", "enum", "input", "scalar", "on", "implements"])
const SCALARS = new Set(["Int", "Float", "String", "Boolean", "ID"])
const CONSTANTS = new Set(["true", "false", "null"])

const isName = (char: string | undefined): boolean => isLetter(char) || isDigit(char) || char === "_"

/** GraphQL documents and schema definitions: operations, fragments, types, variables, directives and descriptions. */
export function tokenizeGraphql(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let i = 0
  let previous = ""
  while (i < length) {
    const char = code[i]!
    let at = i + 1
    let seen = previous
    if (isSpace(char) || char === ",") {
      while (isSpace(code[at]) || code[at] === ",") at++
      out.push(undefined, code.slice(i, at))
    } else if (char === "#") {
      at = code.indexOf("\n", i)
      if (at === -1) at = length
      out.push("comment", code.slice(i, at))
    } else if (char === '"') {
      if (code.startsWith('"""', i)) {
        let close = code.indexOf('"""', i + 3)
        while (close !== -1 && code[close - 1] === "\\") close = code.indexOf('"""', close + 3)
        at = close === -1 ? length : close + 3
      } else {
        while (at < length && code[at] !== '"' && code[at] !== "\n") at += code[at] === "\\" ? 2 : 1
        at = Math.min(code[at] === '"' ? at + 1 : at, length)
      }
      out.push("string", code.slice(i, at))
      seen = "string"
    } else if (char === "$" && isName(code[at])) {
      while (isName(code[at])) at++
      out.push("variable", code.slice(i, at))
      seen = "variable"
    } else if (char === "@" && isName(code[at])) {
      while (isName(code[at])) at++
      out.push("meta", code.slice(i, at))
      seen = "@"
    } else if (isDigit(char) || (char === "-" && isDigit(code[at]))) {
      while (
        isDigit(code[at]) ||
        code[at] === "." ||
        code[at] === "e" ||
        code[at] === "E" ||
        ((code[at] === "-" || code[at] === "+") && (code[at - 1] === "e" || code[at - 1] === "E"))
      )
        at++
      out.push("number", code.slice(i, at))
      seen = "number"
    } else if (isLetter(char) || char === "_") {
      while (isName(code[at])) at++
      const word = code.slice(i, at)
      let next = at
      while (isSpace(code[next]) || code[next] === ",") next++
      const after = code[next]
      if (CONSTANTS.has(word)) out.push("constant", word)
      else if (KEYWORDS.has(word) && after !== ":" && !NAMING.has(previous)) out.push("keyword", word)
      else if (after === ":") out.push("property", word)
      else if (SCALARS.has(word)) out.push("type", word)
      else if (after === "(" || previous === "...") out.push("function", word)
      else if (NAMING.has(previous)) out.push("function", word)
      else if ((DECLARING.has(previous) || TYPE_AFTER.has(previous)) && /^[A-Z]/.test(word)) out.push("type", word)
      else out.push(undefined, word)
      seen = KEYWORDS.has(word) && after !== ":" ? word : "name"
    } else if (code.startsWith("...", i)) {
      at = i + 3
      out.push("operator", "...")
      seen = "..."
    } else {
      out.push("{}()[]".includes(char) ? "punctuation" : ":=|&!".includes(char) ? "operator" : undefined, char)
      seen = char
    }
    previous = seen
    i = at
  }
  return out
}
