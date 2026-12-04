import { isDigit, isLetter, Tokens } from "./tokens.ts"

const KEYWORDS = new Set([
  "if",
  "then",
  "else",
  "elif",
  "fi",
  "for",
  "while",
  "until",
  "do",
  "done",
  "case",
  "esac",
  "in",
  "function",
  "select",
  "time",
  "return",
  "export",
  "local",
  "readonly",
  "declare",
  "unset",
  "break",
  "continue",
])
/** After these a command name follows again. */
const COMMAND_AFTER = new Set(["if", "then", "else", "elif", "while", "until", "do", "time", "!"])
const BUILTINS = new Set([
  "echo",
  "cd",
  "pwd",
  "source",
  "alias",
  "test",
  "printf",
  "read",
  "set",
  "shift",
  "exit",
  "eval",
  "exec",
  "trap",
  "kill",
  "wait",
  "true",
  "false",
  "type",
  "command",
  "builtin",
  "let",
  "umask",
  "ulimit",
  "getopts",
  "hash",
  "jobs",
  "fg",
  "bg",
])
const SPECIAL = "@#?$!*-0123456789"

const isWord = (char: string | undefined): boolean => char !== undefined && !" \t\n\r|&;()<>'\"`$".includes(char)
const isName = (char: string | undefined): boolean => isLetter(char) || isDigit(char) || char === "_"

/** POSIX shell and bash: commands, options, quoting, expansions, comments and here-documents. */
export function tokenizeBash(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let i = 0
  let command = true
  const heredocs: Array<{ delimiter: string; tabs: boolean }> = []

  const variable = (from: number): number => {
    const next = code[from + 1]
    if (next === "{") {
      const close = code.indexOf("}", from + 2)
      return close === -1 ? length : close + 1
    }
    if (next !== undefined && SPECIAL.includes(next)) return from + 2
    let at = from + 1
    while (isName(code[at])) at++
    return at
  }

  while (i < length) {
    const char = code[i]!
    let at = i + 1
    if (char === "\n") {
      out.push(undefined, char)
      command = true
      for (const { delimiter, tabs } of heredocs.splice(0)) {
        let line = at
        while (line < length) {
          let end = code.indexOf("\n", line)
          if (end === -1) end = length
          const text = code.slice(line, end)
          line = end
          if ((tabs ? text.replace(/^\t+/, "") : text) === delimiter) break
          line = Math.min(end + 1, length)
        }
        out.push("string", code.slice(at, line))
        at = line
      }
    } else if (char === " " || char === "\t" || char === "\r") {
      while (code[at] === " " || code[at] === "\t" || code[at] === "\r") at++
      out.push(undefined, code.slice(i, at))
    } else if (char === "\\") {
      at = Math.min(i + 2, length)
      out.push(undefined, code.slice(i, at))
    } else if (char === "#") {
      at = code.indexOf("\n", i)
      if (at === -1) at = length
      out.push("comment", code.slice(i, at))
    } else if (char === "'") {
      const close = code.indexOf("'", i + 1)
      at = close === -1 ? length : close + 1
      out.push("string", code.slice(i, at))
      command = false
    } else if (char === '"') {
      let start = i
      while (at < length && code[at] !== '"') {
        if (code[at] === "\\") at += 2
        else if (
          code[at] === "$" &&
          (code[at + 1] === "{" || isName(code[at + 1]) || SPECIAL.includes(code[at + 1] ?? " "))
        ) {
          out.push("string", code.slice(start, at))
          const end = Math.min(variable(at), length)
          out.push("variable", code.slice(at, end))
          start = at = end
        } else at++
      }
      at = Math.min(at < length ? at + 1 : at, length)
      out.push("string", code.slice(start, at))
      command = false
    } else if (char === "$" && code[i + 1] === "(") {
      at = code[i + 2] === "(" ? i + 3 : i + 2
      out.push("punctuation", code.slice(i, at))
      command = at === i + 2
    } else if (char === "$" && (code[i + 1] === "{" || isName(code[i + 1]) || SPECIAL.includes(code[i + 1] ?? " "))) {
      at = variable(i)
      out.push("variable", code.slice(i, at))
      command = false
    } else if (char === "<" && code[i + 1] === "<" && code[i + 2] !== "<") {
      const match = /^<<(-?)[ \t]*(['"]?)([A-Za-z_][\w-]*)\2/.exec(code.slice(i, i + 80))
      if (match) {
        heredocs.push({ delimiter: match[3]!, tabs: match[1] === "-" })
        out.push("operator", `<<${match[1]}`)
        at = i + match[0].length
        out.push("string", code.slice(i + 2 + match[1]!.length, at))
      } else {
        at = i + 2
        out.push("operator", "<<")
      }
    } else if ("|&;".includes(char)) {
      while (code[at] === char) at++
      out.push("operator", code.slice(i, at))
      command = true
    } else if (char === "(" || char === ")" || char === "`") {
      out.push("punctuation", char)
      command = char !== ")"
    } else if (char === "<" || char === ">") {
      while (code[at] === ">" || code[at] === "&" || code[at] === "<") at++
      out.push("operator", code.slice(i, at))
    } else {
      while (isWord(code[at])) at++
      const word = code.slice(i, at)
      const assignment = command ? /^[A-Za-z_]\w*(?:\[[^\]]*\])?\+?=/.exec(word) : null
      if (assignment) {
        const name = assignment[0].replace(/\+?=$/, "")
        out.push("variable", name)
        out.push("operator", assignment[0].slice(name.length))
        out.push(undefined, word.slice(assignment[0].length))
      } else if (command && (KEYWORDS.has(word) || word === "!")) {
        out.push("keyword", word)
        command = COMMAND_AFTER.has(word)
      } else if (command) {
        out.push(BUILTINS.has(word) ? "builtin" : "function", word)
        command = false
      } else if (word === "in" || word === "do" || word === "then") {
        out.push("keyword", word)
        command = word !== "in"
      } else if (word.startsWith("-") && word.length > 1 && !isDigit(word[1])) {
        out.push("attribute", word)
      } else if (/^\d+$/.test(word)) {
        out.push("number", word)
      } else {
        out.push(undefined, word)
      }
    }
    i = at
  }
  return out
}
