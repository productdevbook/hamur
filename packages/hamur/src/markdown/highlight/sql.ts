import { isDigit, isLetter, isSpace, Tokens } from "./tokens.ts"

const KEYWORDS = new Set(
  "select from where and or not in is as on join inner left right full outer cross natural using group by order having limit offset union all intersect except distinct insert into values update set delete create alter drop table view index database schema if exists primary key foreign references constraint unique default check add column rename to truncate begin commit rollback transaction case when then else end between like ilike similar escape asc desc with recursive returning grant revoke over partition window rows range unbounded preceding following current row fetch first next only lateral cascade restrict temporary temp replace trigger function procedure return returns language declare cursor for each execute explain analyze vacuum".split(
    " ",
  ),
)
const TYPES = new Set(
  "int integer bigint smallint tinyint serial bigserial decimal numeric real float double precision boolean bool char varchar text uuid date time timestamp timestamptz interval json jsonb bytea blob clob binary varbinary money".split(
    " ",
  ),
)
const CONSTANTS = new Set(["null", "true", "false", "unknown"])

const isName = (char: string | undefined): boolean => isLetter(char) || isDigit(char) || char === "_" || char === "$"

/** SQL of the common dialects: comments, quoted strings and identifiers, numbers, parameters, keywords, types and functions. */
export function tokenizeSql(code: string, out: Tokens = new Tokens()): Tokens {
  const length = code.length
  let i = 0
  while (i < length) {
    const char = code[i]!
    let at = i + 1
    if (isSpace(char)) {
      while (isSpace(code[at])) at++
      out.push(undefined, code.slice(i, at))
    } else if ((char === "-" && code[at] === "-") || char === "#") {
      at = code.indexOf("\n", i)
      if (at === -1) at = length
      out.push("comment", code.slice(i, at))
    } else if (char === "/" && code[at] === "*") {
      const close = code.indexOf("*/", i + 2)
      at = close === -1 ? length : close + 2
      out.push("comment", code.slice(i, at))
    } else if (char === "'" || char === '"' || char === "`") {
      while (at < length) {
        if (code[at] === char) {
          if (code[at + 1] === char) at += 2
          else break
        } else at += code[at] === "\\" && char === "'" ? 2 : 1
      }
      at = Math.min(at + 1, length)
      out.push(char === "'" ? "string" : "variable", code.slice(i, at))
    } else if (isDigit(char) || (char === "." && isDigit(code[at]))) {
      at = i
      while (
        isDigit(code[at]) ||
        code[at] === "." ||
        isLetter(code[at]) ||
        ((code[at] === "-" || code[at] === "+") &&
          (code[at - 1] === "e" || code[at - 1] === "E") &&
          !isLetter(code[i + 1]))
      )
        at++
      out.push("number", code.slice(i, at))
    } else if (
      (char === "$" || char === ":" || char === "@") &&
      isName(code[at]) &&
      !(char === ":" && code[at] === ":")
    ) {
      while (isName(code[at])) at++
      out.push("variable", code.slice(i, at))
    } else if (char === "?") {
      out.push("variable", char)
    } else if (isLetter(char) || char === "_") {
      while (isName(code[at])) at++
      const word = code.slice(i, at)
      const lower = word.toLowerCase()
      let next = at
      while (code[next] === " " || code[next] === "\t") next++
      if (KEYWORDS.has(lower)) out.push("keyword", word)
      else if (CONSTANTS.has(lower)) out.push("constant", word)
      else if (TYPES.has(lower)) out.push("type", word)
      else if (code[next] === "(") out.push("function", word)
      else out.push(undefined, word)
    } else if ("=<>+-*/%|&!~^:".includes(char)) {
      while ("=<>|&:".includes(code[at] ?? " ")) at++
      out.push("operator", code.slice(i, at))
    } else {
      out.push("(),;.[]".includes(char) ? "punctuation" : undefined, char)
    }
    i = at
  }
  return out
}
