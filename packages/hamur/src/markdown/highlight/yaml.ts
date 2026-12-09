import { isDigit, isLetter, Tokens } from "./tokens.ts"

const CONSTANTS = new Set([
  "true",
  "false",
  "null",
  "~",
  "yes",
  "no",
  "on",
  "off",
  "True",
  "False",
  "Null",
  "TRUE",
  "FALSE",
  "NULL",
  "Yes",
  "No",
  "YES",
  "NO",
  "On",
  "Off",
  "ON",
  "OFF",
])
const NUMBER =
  /^[-+]?(?:0x[\da-fA-F_]+|0o[0-7_]+|\d[\d_]*(?:\.[\d_]*)?(?:[eE][-+]?\d+)?|\.\d[\d_]*(?:[eE][-+]?\d+)?|\.inf|\.nan)$/

/** YAML read one line at a time: keys, sequence dashes, scalars, flow collections, anchors, tags and block scalars. */
export function tokenizeYaml(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let block = -1
  let start = 0
  while (start < length) {
    let end = code.indexOf("\n", start)
    if (end === -1) end = length
    block = line(start, end, block)
    if (end < length) out.push(undefined, "\n")
    start = end + 1
  }
  return out

  function line(from: number, end: number, owner: number): number {
    let at = from
    while (code[at] === " " || code[at] === "\t") at++
    const indent = at - from
    out.push(undefined, code.slice(from, at))
    if (owner >= 0) {
      if (at === end || indent > owner) {
        out.push("string", code.slice(at, end))
        return owner
      }
      owner = -1
    }
    if (
      indent === 0 &&
      (code.startsWith("---", at) || code.startsWith("...", at)) &&
      (at + 3 === end || code[at + 3] === " ")
    ) {
      out.push("meta", code.slice(at, at + 3))
      at += 3
    }
    while (code[at] === "-" && (at + 1 === end || code[at + 1] === " ")) {
      out.push("punctuation", "-")
      at++
      const space = at
      while (code[at] === " ") at++
      out.push(undefined, code.slice(space, at))
    }
    const colon = keyEnd(at, end)
    if (colon !== -1) {
      const key = code.slice(at, colon)
      out.push("property", key)
      out.push("punctuation", ":")
      at = colon + 1
    }
    return value(at, end, indent)
  }

  function keyEnd(from: number, end: number): number {
    const first = code[from]
    let at = from
    if (first === '"' || first === "'") {
      at = from + 1
      while (at < end && code[at] !== first) at += first === '"' && code[at] === "\\" ? 2 : 1
      at++
      while (code[at] === " ") at++
      return at < end && code[at] === ":" && (at + 1 === end || code[at + 1] === " ") ? at : -1
    }
    if (
      first === "#" ||
      first === "{" ||
      first === "[" ||
      first === "&" ||
      first === "*" ||
      first === "!" ||
      first === "|" ||
      first === ">"
    )
      return -1
    while (at < end) {
      const char = code[at]
      if (char === ":" && (at + 1 === end || code[at + 1] === " ")) return at
      if (char === "#" && code[at - 1] === " ") return -1
      at++
    }
    return -1
  }

  function value(from: number, end: number, indent: number): number {
    let at = from
    let depth = 0
    let first = true
    let block = -1
    while (at < end) {
      const char = code[at]!
      let next = at + 1
      if (char === " " || char === "\t") {
        while (code[next] === " " || code[next] === "\t") next++
        out.push(undefined, code.slice(at, next))
        at = next
        continue
      }
      if (char === "#" && (at === from || code[at - 1] === " " || code[at - 1] === "\t")) {
        out.push("comment", code.slice(at, end))
        break
      }
      if (char === '"' || char === "'") {
        while (next < end && code[next] !== char) next += char === '"' && code[next] === "\\" ? 2 : 1
        next = Math.min(next + 1, end)
        const key = depth > 0 && code[next] === ":"
        out.push(key ? "property" : "string", code.slice(at, next))
      } else if ((char === "&" || char === "*") && isWordChar(code[at + 1])) {
        while (next < end && !" ,]}".includes(code[next]!)) next++
        out.push("variable", code.slice(at, next))
      } else if (char === "!") {
        while (next < end && !" ,]}".includes(code[next]!)) next++
        out.push("type", code.slice(at, next))
      } else if ((char === "|" || char === ">") && first) {
        while (next < end && "+-0123456789".includes(code[next]!)) next++
        let rest = next
        while (code[rest] === " ") rest++
        if (rest === end || code[rest] === "#") {
          out.push("operator", code.slice(at, next))
          block = indent
        } else out.push(undefined, code.slice(at, next))
      } else if (char === "{" || char === "[") {
        depth++
        out.push("punctuation", char)
      } else if (char === "}" || char === "]") {
        if (depth > 0) depth--
        out.push("punctuation", char)
      } else if (char === "," && depth > 0) {
        out.push("punctuation", char)
      } else if (char === ":" && depth > 0 && (next === end || code[next] === " ")) {
        out.push("punctuation", char)
      } else {
        while (
          next < end &&
          !(depth > 0 && ",[]{}".includes(code[next]!)) &&
          !(code[next] === " " && code[next + 1] === "#") &&
          !(depth > 0 && code[next] === ":" && (code[next + 1] === " " || next + 1 === end))
        )
          next++
        const word = code.slice(at, next).replace(/[ \t]+$/, "")
        next = at + word.length
        if (depth > 0 && code[next] === ":") out.push("property", word)
        else if (CONSTANTS.has(word)) out.push("constant", word)
        else if (NUMBER.test(word)) out.push("number", word)
        else out.push(undefined, word)
      }
      first = false
      at = next
    }
    return block
  }
}

function isWordChar(char: string | undefined): boolean {
  return isLetter(char) || isDigit(char) || char === "_" || char === "-"
}
