const ID_CHAR = /[\w$]/
const REGEX_AFTER = new Set([
  "(",
  ",",
  "=",
  ":",
  "[",
  "!",
  "&",
  "|",
  "?",
  "{",
  ";",
  "+",
  "-",
  "*",
  "%",
  "<",
  ">",
  "~",
  "^",
])
const KEYWORDS_BEFORE_REGEX = new Set([
  "return",
  "typeof",
  "case",
  "do",
  "else",
  "in",
  "instanceof",
  "new",
  "void",
  "delete",
  "throw",
  "yield",
  "await",
  "of",
])

/**
 * `source` with every comment, string, template text and regular expression body replaced by spaces (newlines and
 * the quote characters stay), so offsets in the result are offsets in the source and brackets and identifiers found
 * in it are code. `${…}` of a template stays code.
 */
export function mask(source: string): string {
  const out: string[] = []
  let kept = 0
  const blank = (from: number, to: number) => {
    if (to <= from) return
    out.push(source.slice(kept, from), source.slice(from, to).replace(/[^\n\r]/g, " "))
    kept = to
  }
  const templates: number[] = []
  let braces = 0
  let last = ""
  let word = ""
  let i = 0
  const n = source.length

  function template(): void {
    const start = i
    while (i < n) {
      const c = source[i]!
      if (c === "\\") i += 2
      else if (c === "`") {
        blank(start, i)
        i++
        last = "`"
        return
      } else if (c === "$" && source[i + 1] === "{") {
        blank(start, i)
        i += 2
        templates.push(braces)
        braces = 0
        last = "{"
        word = ""
        return
      } else i++
    }
    blank(start, n)
  }

  while (i < n) {
    const c = source[i]!
    const next = source[i + 1]
    if (c === "/" && next === "/") {
      const end = source.indexOf("\n", i)
      const to = end === -1 ? n : end
      blank(i, to)
      i = to
    } else if (c === "/" && next === "*") {
      const end = source.indexOf("*/", i + 2)
      const to = end === -1 ? n : end + 2
      blank(i, to)
      i = to
    } else if (c === '"' || c === "'") {
      const start = ++i
      while (i < n && source[i] !== c && source[i] !== "\n") i += source[i] === "\\" ? 2 : 1
      blank(start, Math.min(i, n))
      i++
      last = c
      word = ""
    } else if (c === "`") {
      i++
      template()
    } else if (c === "}" && templates.length && braces === 0) {
      braces = templates.pop()!
      i++
      template()
    } else if (c === "/" && (REGEX_AFTER.has(last) || last === "" || KEYWORDS_BEFORE_REGEX.has(word))) {
      const start = ++i
      let inClass = false
      while (i < n && source[i] !== "\n") {
        const d = source[i]!
        if (d === "\\") i++
        else if (d === "[") inClass = true
        else if (d === "]") inClass = false
        else if (d === "/" && !inClass) break
        i++
      }
      blank(start, Math.min(i, n))
      i++
      last = "/"
      word = ""
    } else {
      if (c === "{") braces++
      else if (c === "}") braces--
      const id = ID_CHAR.test(c)
      if (id) word = ID_CHAR.test(source[i - 1] ?? " ") ? word + c : c
      else if (!/\s/.test(c)) word = ""
      if (!/\s/.test(c)) last = id || ((c === "+" || c === "-") && source[i - 1] === c) ? "a" : c
      i++
    }
  }
  out.push(source.slice(kept))
  return out.join("")
}

const SCRIPT_ELEMENT = /(<script\b[^>]*>)([\s\S]*?)<\/script>/g

/** The code of each `<script>` block of a `.vue` or `.svelte` file: where it starts and ends in `source`, and its language. */
export function scriptBlocks(source: string): Array<{ start: number; end: number; lang: "ts" | "js" }> {
  return [...source.matchAll(SCRIPT_ELEMENT)].map((block) => {
    const start = block.index + block[1]!.length
    return { start, end: start + block[2]!.length, lang: /\blang\s*=\s*["']tsx?["']/.test(block[1]!) ? "ts" : "js" }
  })
}

/** The index of the bracket closing the one at `open` in masked code, or -1. */
export function closing(masked: string, open: number): number {
  let depth = 0
  for (let i = open; i < masked.length; i++) {
    const c = masked[i]
    if (c === "(" || c === "[" || c === "{") depth++
    else if (c === ")" || c === "]" || c === "}") {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

/** The members of the object literal that opens at `open` in masked code, split at the commas of its own level. */
export function members(masked: string, open: number, close: number): Array<{ start: number; end: number }> {
  const parts: Array<{ start: number; end: number }> = []
  let depth = 0
  let from = open + 1
  for (let i = open + 1; i < close; i++) {
    const c = masked[i]
    if (c === "(" || c === "[" || c === "{") depth++
    else if (c === ")" || c === "]" || c === "}") depth--
    else if (c === "," && depth === 0) {
      parts.push({ start: from, end: i })
      from = i + 1
    }
  }
  parts.push({ start: from, end: close })
  return parts.filter((part) => masked.slice(part.start, part.end).trim() !== "")
}

export interface CallSite {
  name: string
  /** Offset of the callee's first character. */
  start: number
  /** Offset of the `(`. */
  open: number
  /** Offset of the `)`. */
  close: number
}

/** Every call `callee(…)` or `callee<T>(…)` in masked code, where `callees` are regular expression sources, that is not a property access, outermost first and not overlapping. */
export function findCalls(masked: string, callees: readonly string[]): CallSite[] {
  const pattern = new RegExp(
    `(?<![\\w$.])(${callees.join("|")})(?![\\w$])\\s*(?:<[^()<>]*(?:<[^()<>]*>[^()<>]*)*>)?\\s*\\(`,
    "g",
  )
  const calls: CallSite[] = []
  let until = -1
  for (const found of masked.matchAll(pattern)) {
    if (found.index < until) continue
    const open = found.index + found[0].length - 1
    const close = closing(masked, open)
    if (close === -1) continue
    calls.push({ name: found[1]!, start: found.index, open, close })
    until = close
  }
  return calls
}

export interface ImportBinding {
  imported: string
  local: string
  /** The binding's text in the clause (`a as b`). */
  text: string
  kind: "default" | "namespace" | "named"
  typeOnly: boolean
}

export interface ImportStatement {
  /** Offset of `import`. */
  start: number
  /** Offset after the statement (a `;` included). */
  end: number
  /** Offsets of the clause between `import` and `from`; `undefined` for `import "x"`. */
  clause?: { start: number; end: number }
  specifier: string
  bindings: ImportBinding[]
  typeOnly: boolean
}

const NAMED = /^(?:type\s+)?([\w$]+)(?:\s+as\s+([\w$]+))?$/

function parseClause(text: string): ImportBinding[] | undefined {
  const bindings: ImportBinding[] = []
  let rest = text.trim()
  const named = /\{([^{}]*)\}/.exec(rest)
  if (named) {
    for (const part of named[1]!.split(",")) {
      const item = part.trim()
      if (!item) continue
      const match = NAMED.exec(item)
      if (!match) return undefined
      bindings.push({
        imported: match[1]!,
        local: match[2] ?? match[1]!,
        text: item,
        kind: "named",
        typeOnly: item.startsWith("type "),
      })
    }
    rest = (rest.slice(0, named.index) + rest.slice(named.index + named[0].length)).trim()
  }
  const namespace = /^(?:([\w$]+)\s*,\s*)?\*\s*as\s+([\w$]+)$/.exec(rest)
  if (namespace) {
    if (namespace[1])
      bindings.unshift({
        imported: "default",
        local: namespace[1],
        text: namespace[1],
        kind: "default",
        typeOnly: false,
      })
    bindings.unshift({
      imported: "*",
      local: namespace[2]!,
      text: `* as ${namespace[2]}`,
      kind: "namespace",
      typeOnly: false,
    })
    return bindings
  }
  rest = rest.replace(/,\s*$/, "").trim()
  if (rest) {
    if (!/^[\w$]+$/.test(rest)) return undefined
    bindings.unshift({ imported: "default", local: rest, text: rest, kind: "default", typeOnly: false })
  }
  return bindings
}

/** The top-level static imports of a module, from the masked code and the source it came from. */
export function parseImports(source: string, masked: string): ImportStatement[] {
  const found: ImportStatement[] = []
  for (const match of masked.matchAll(/(?<![\w$.])import(?![\w$])(?!\s*[(.])/g)) {
    const start = match.index
    const quote = /["']/.exec(masked.slice(start + 6))
    if (!quote) continue
    const quoteAt = start + 6 + quote.index
    const stringEnd = masked.indexOf(masked[quoteAt]!, quoteAt + 1)
    if (stringEnd === -1) continue
    const specifier = source.slice(quoteAt + 1, stringEnd)
    const before = masked.slice(start + 6, quoteAt)
    let end = stringEnd + 1
    const attributes = /^\s*(?:with|assert)\s*\{/.exec(masked.slice(end))
    if (attributes) {
      const brace = end + attributes[0].length - 1
      const stop = closing(masked, brace)
      if (stop !== -1) end = stop + 1
    }
    const semicolon = /^[ \t]*;/.exec(masked.slice(end))
    if (semicolon) end += semicolon[0].length
    const from = /\bfrom\s*$/.exec(before)
    if (!from) {
      if (before.trim() === "") found.push({ start, end, specifier, bindings: [], typeOnly: false })
      continue
    }
    const clauseStart = start + 6
    const clauseEnd = clauseStart + from.index
    let text = source.slice(clauseStart, clauseEnd)
    const typeOnly = /^\s*type(?=[\s{*])/.test(text) && !/^\s*type\s+from\b/.test(text)
    if (typeOnly) {
      found.push({
        start,
        end,
        clause: { start: clauseStart, end: clauseEnd },
        specifier,
        bindings: [],
        typeOnly: true,
      })
      continue
    }
    text = text.trim()
    const bindings = parseClause(text)
    if (!bindings) continue
    found.push({ start, end, clause: { start: clauseStart, end: clauseEnd }, specifier, bindings, typeOnly: false })
  }
  return found
}

function rebuildClause(bindings: ImportBinding[]): string {
  const parts: string[] = []
  const named = bindings.filter((binding) => binding.kind === "named").map((binding) => binding.text)
  const head = bindings.find((binding) => binding.kind === "default")
  const namespace = bindings.find((binding) => binding.kind === "namespace")
  if (head) parts.push(head.text)
  if (namespace) parts.push(namespace.text)
  if (named.length) parts.push(`{ ${named.join(", ")} }`)
  return ` ${parts.join(", ")} `
}

export interface Edit {
  start: number
  end: number
  text: string
}

export function applyEdits(source: string, edits: Edit[]): string {
  let result = ""
  let at = 0
  for (const edit of [...edits].sort((a, b) => a.start - b.start)) {
    result += source.slice(at, edit.start) + edit.text
    at = edit.end
  }
  return result + source.slice(at)
}

/**
 * Removes from `source` the imported names in `names` that nothing references any more, and a whole import whose names
 * are all gone. A name outside `names`, a side-effect import and a `import type` stay.
 */
export function dropUnusedImports(source: string, names: ReadonlySet<string>): string {
  if (!names.size) return source
  const masked = mask(source)
  const imports = parseImports(source, masked)
  const code = masked.split("")
  for (const statement of imports)
    for (let i = statement.start; i < statement.end; i++) if (code[i] !== "\n") code[i] = " "
  const body = code.join("")
  const used = (name: string) => new RegExp(`(?<![\\w$.])${name.replace(/\$/g, "\\$")}(?![\\w$])`).test(body)
  const edits: Edit[] = []
  for (const statement of imports) {
    if (!statement.clause || statement.typeOnly || !statement.bindings.length) continue
    const kept = statement.bindings.filter(
      (binding) => binding.typeOnly || !names.has(binding.local) || used(binding.local),
    )
    if (kept.length === statement.bindings.length) continue
    if (!kept.length) edits.push({ start: statement.start, end: statement.end, text: "" })
    else edits.push({ start: statement.clause.start, end: statement.clause.end, text: rebuildClause(kept) })
  }
  return applyEdits(source, edits)
}

/** The identifiers in `text`, as a set. */
export function identifiers(text: string): Set<string> {
  return new Set(text.match(/[A-Za-z_$][\w$]*/g))
}
