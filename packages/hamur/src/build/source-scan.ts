const IDENTIFIER = /[\p{ID_Continue}$‌‍]/u
const LETTER = /\p{ID_Start}/u
const SPACE = /\s/
const EXPRESSION_AFTER = new Set([
  "",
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
  "/",
  "<",
  ">",
  "~",
  "^",
  "=>",
  "...",
  ")head",
  "}block",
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
const KEYWORDS = new Set([...EXPRESSION_AFTER].filter((token) => /^[a-z]/.test(token)))
const BLOCK_AFTER = new Set(["", ")", ")head", "=>", ";", "{", "}", "}block", "else", "do", "try", "finally"])
const HEADS = new Set(["if", "while", "for", "with"])

function identifierChar(code: number): boolean {
  return (
    (code >= 97 && code <= 122) ||
    (code >= 65 && code <= 90) ||
    (code >= 48 && code <= 57) ||
    code === 95 ||
    code === 36 ||
    (code > 127 && ((code >= 0xd800 && code <= 0xdfff) || IDENTIFIER.test(String.fromCharCode(code))))
  )
}

function letter(code: number): boolean {
  return (
    (code >= 97 && code <= 122) || (code >= 65 && code <= 90) || (code > 127 && LETTER.test(String.fromCharCode(code)))
  )
}

function space(code: number): boolean {
  return code === 32 || (code >= 9 && code <= 13) || (code > 127 && SPACE.test(String.fromCharCode(code)))
}

/** Whether a script at `path` may hold JSX: every script but TypeScript's `.ts`, `.mts` and `.cts`. */
export function jsxOf(path: string): boolean {
  return !/\.[cm]?ts$/.test(path)
}

/**
 * `source` with every comment, string, template text, regular expression body and, with `jsx`, JSX text and attribute
 * string replaced by spaces (newlines and the quote characters stay), so offsets in the result are offsets in the
 * source and brackets and identifiers found in it are code. `${…}` of a template and `{…}` of JSX stay code, and so do
 * the names of a JSX element and its attributes. `keepStrings` blanks the comments only.
 */
export function mask(source: string, options: { jsx: boolean; keepStrings?: boolean }): string {
  const kept = MASKS[(options.jsx ? 1 : 0) + (options.keepStrings === true ? 2 : 0)]!
  const hit = kept.masks.get(source)
  if (hit !== undefined) return hit
  const masked = maskSource(source, options.jsx, options.keepStrings === true)
  if (source.length > MASKS_KEPT_CHARS) return masked
  for (const old of kept.masks.keys()) {
    if (kept.chars + source.length <= MASKS_KEPT_CHARS) break
    kept.masks.delete(old)
    kept.chars -= old.length
  }
  kept.masks.set(source, masked)
  kept.chars += source.length
  return masked
}

// Every step of a file's transform chain masks the same source, and so does each build of one process.
const MASKS_KEPT_CHARS = 2_000_000
const MASKS = [0, 1, 2, 3].map(() => ({ masks: new Map<string, string>(), chars: 0 }))

function maskSource(source: string, jsx: boolean, keepStrings: boolean): string {
  const n = source.length
  const out: string[] = []
  let kept = 0
  let i = 0

  const blank = (from: number, to: number, comment: boolean): void => {
    const end = Math.min(to, n)
    if (end <= from || (keepStrings && !comment)) return
    out.push(source.slice(kept, from), source.slice(from, end).replace(/[^\n\r]/g, " "))
    kept = end
  }

  function comment(): boolean {
    const next = source[i + 1]
    if (next === "/") {
      const end = source.indexOf("\n", i)
      const to = end === -1 ? n : end
      blank(i, to, true)
      i = to
      return true
    }
    if (next === "*") {
      const end = source.indexOf("*/", i + 2)
      const to = end === -1 ? n : end + 2
      blank(i, to, true)
      i = to
      return true
    }
    return false
  }

  function string(quote: string): void {
    const from = ++i
    while (i < n) {
      const c = source[i]
      if (c === quote || c === "\n") break
      i += c === "\\" ? (source[i + 1] === "\r" && source[i + 2] === "\n" ? 3 : 2) : 1
    }
    blank(from, i, false)
    if (source[i] === quote) i++
  }

  function template(): void {
    let from = ++i
    while (i < n) {
      const c = source[i]
      if (c === "\\") i += 2
      else if (c === "`") {
        blank(from, i, false)
        i++
        return
      } else if (c === "$" && source[i + 1] === "{") {
        blank(from, i, false)
        i += 2
        code(true)
        from = ++i
      } else i++
    }
    blank(from, n, false)
  }

  function regex(): void {
    const from = ++i
    let inClass = false
    while (i < n && source[i] !== "\n") {
      const c = source[i]
      if (c === "\\") i++
      else if (c === "[") inClass = true
      else if (c === "]") inClass = false
      else if (c === "/" && !inClass) break
      i++
    }
    blank(from, i, false)
    if (source[i] === "/") {
      i++
      while (i < n && identifierChar(source.charCodeAt(i))) i++
    }
  }

  function opensElement(): boolean {
    const next = source.charCodeAt(i + 1)
    if (next === 62) return true
    if (!letter(next) && next !== 95 && next !== 36) return false
    let end = i + 1
    while (end < n && identifierChar(source.charCodeAt(end))) end++
    if (source[end] === ",") return false
    let word = end
    while (word < n && space(source.charCodeAt(word))) word++
    return !(word > end && source.startsWith("extends", word) && !identifierChar(source.charCodeAt(word + 7)))
  }

  function element(): void {
    i++
    while (i < n) {
      const c = source[i]!
      if (!identifierChar(source.charCodeAt(i)) && c !== "." && c !== ":" && c !== "-") break
      i++
    }
    if (source[i] === "<")
      for (let depth = 0; i < n; i++) {
        if (source[i] === "<") depth++
        else if (source[i] === ">" && source[i - 1] !== "=" && --depth === 0) {
          i++
          break
        }
      }
    while (i < n) {
      const c = source[i]
      if (c === ">") {
        i++
        children()
        return
      }
      if (c === "/") {
        if (comment()) continue
        i++
        while (i < n && space(source.charCodeAt(i))) i++
        if (source[i] === ">") i++
        return
      }
      if (c === "{") {
        i++
        code(true)
        i++
      } else if (c === '"' || c === "'") {
        const from = ++i
        const end = source.indexOf(c, i)
        i = end === -1 ? n : end
        blank(from, i, false)
        i++
      } else if (c === "<") element()
      else i++
    }
  }

  function children(): void {
    while (i < n) {
      const c = source[i]
      if (c === "{") {
        i++
        code(true)
        i++
      } else if (c === "<") {
        let next = i + 1
        while (next < n && space(source.charCodeAt(next))) next++
        if (source[next] === "/") {
          const end = source.indexOf(">", next)
          i = end === -1 ? n : end + 1
          return
        }
        element()
      } else {
        const from = i
        while (i < n && source[i] !== "<" && source[i] !== "{") i++
        blank(from, i, false)
      }
    }
  }

  /** Reads code up to the end, or with `nested` up to the `}` that closes the `${` or JSX `{` before it. */
  function code(nested: boolean): void {
    let last = nested ? "(" : ""
    let before = ""
    const parens: boolean[] = []
    const blocks: boolean[] = []
    const take = (token: string, length: number): void => {
      before = last
      last = token
      i += length
    }
    while (i < n) {
      const c = source[i]!
      const at = source.charCodeAt(i)
      if (space(at)) i++
      else if (identifierChar(at)) {
        const from = i
        while (i < n && identifierChar(source.charCodeAt(i))) i++
        before = last
        last = last === "." || last === "#" || (at >= 48 && at <= 57) ? "a" : source.slice(from, i)
      } else if (c === "/") {
        if (comment()) continue
        if (EXPRESSION_AFTER.has(last)) {
          regex()
          take("a", 0)
        } else if (source[i + 1] === "=") take("=", 2)
        else take("/", 1)
      } else if (c === '"' || c === "'") {
        string(c)
        take("a", 0)
      } else if (c === "`") {
        template()
        take("a", 0)
      } else if (c === "<") {
        if (jsx && EXPRESSION_AFTER.has(last) && opensElement()) {
          element()
          take("a", 0)
        } else if (source[i + 1] === "<") take("<", source[i + 2] === "=" ? 3 : 2)
        else take("<", source[i + 1] === "=" ? 2 : 1)
      } else if (c === "(") {
        parens.push(HEADS.has(last) || (last === "await" && before === "for"))
        take("(", 1)
      } else if (c === ")") take(parens.pop() ? ")head" : ")", 1)
      else if (c === "{") {
        blocks.push(BLOCK_AFTER.has(last))
        take("{", 1)
      } else if (c === "}") {
        if (blocks.length) take(blocks.pop() ? "}block" : "}", 1)
        else if (nested) return
        else take("}", 1)
      } else if (c === "!") {
        if (source[i + 1] === "=") take("=", source[i + 2] === "=" ? 3 : 2)
        else if (last === ")" || last === "]" || (identifierChar(last.charCodeAt(0)) && !KEYWORDS.has(last)))
          take("a", 1)
        else take("!", 1)
      } else if (c === "=") take(source[i + 1] === ">" ? "=>" : "=", source[i + 1] === ">" ? 2 : 1)
      else if ((c === "+" || c === "-") && source[i + 1] === c) take("a", 2)
      else if (c === "." && source[i + 1] === "." && source[i + 2] === ".") take("...", 3)
      else take(c, 1)
    }
  }

  if (source.startsWith("#!")) {
    const end = source.indexOf("\n")
    i = end === -1 ? n : end
    blank(0, i, true)
  }
  code(false)
  out.push(source.slice(kept))
  return out.join("")
}

/** A comment, or a script element: a quoted attribute value may hold a `>`, as in `generics="T extends Record<string, X>"`. */
const SCRIPT_ELEMENT =
  /<!--[\s\S]*?-->|(<script(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>)(?:(?<=\/>)|([\s\S]*?)(<\/script\s*>))/g
const SCRIPT_LANG = /\blang\s*=\s*["'](tsx|ts|jsx|js)["']/

/** The code of each `<script>` block of a `.vue` or `.svelte` file: where it starts and ends in `source`, its language (`"js"` without `lang`), its opening `tag` and its `close`. A block in a comment is none, and one that closes itself is empty. */
export function scriptBlocks(
  source: string,
): Array<{ start: number; end: number; lang: "ts" | "tsx" | "js" | "jsx"; tag: string; close: string }> {
  return [...source.matchAll(SCRIPT_ELEMENT)].flatMap(({ index, 1: tag, 2: code = "", 3: close = "" }) => {
    if (tag === undefined) return []
    const start = index + tag.length
    const lang = (SCRIPT_LANG.exec(tag)?.[1] ?? "js") as "ts" | "tsx" | "js" | "jsx"
    return [{ start, end: start + code.length, lang, tag, close }]
  })
}

const ESCAPES: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", 0: "\0", "\n": "" }

/** The value of a string literal (or a template without `${}`) between `start` and `end`; `undefined` for any other expression. */
export function stringLiteral(code: string, masked: string, start: number, end: number): string | undefined {
  // the quotes are found in the masked text: a comment beside the literal is blank there
  const span = masked.slice(start, end)
  const quote = /^\s*(["'`])\s*\1\s*$/.exec(span)?.[1]
  if (!quote) return undefined
  const text = code.slice(start + span.indexOf(quote) + 1, start + span.lastIndexOf(quote))
  if (quote === "`" && text.includes("${")) return undefined
  return text.replace(
    /\\(?:u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|([\s\S]))/g,
    (_, long: string, unicode: string, hex: string, char: string) =>
      long || unicode || hex ? String.fromCodePoint(parseInt(long || unicode || hex, 16)) : (ESCAPES[char] ?? char),
  )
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

/** The offset after the `>` that closes the type argument list opening at `open`, or -1; `=>` is an arrow, and brackets inside nest. */
function typeArgumentsEnd(masked: string, open: number): number {
  let angle = 0
  let nest = 0
  for (let i = open; i < masked.length; i++) {
    const c = masked[i]
    if (c === "(" || c === "[" || c === "{") nest++
    else if (c === ")" || c === "]" || c === "}") {
      if (--nest < 0) return -1
    } else if (nest === 0) {
      if (c === "<") angle++
      else if (c === ">" && masked[i - 1] !== "=" && --angle === 0) return i + 1
    }
  }
  return -1
}

const AFTER_GET_OR_SET = /(?<=(?<![\w$.])[gs]et\s+)/y

/** Whether the name at `at` is an accessor's: a body follows its parameters, where a call after a variable `get` and a line break has none. */
function isAccessor(masked: string, at: number, close: number): boolean {
  AFTER_GET_OR_SET.lastIndex = at
  return AFTER_GET_OR_SET.test(masked) && /^\s*[:{]/.test(masked.slice(close + 1))
}

/** Every call `callee(…)` or `callee<T>(…)` in masked code, where `callees` are regular expression sources, that is not a property access or an accessor (`get callee() {…}`), outermost first and not overlapping. `T` nests to any depth. */
export function findCalls(masked: string, callees: readonly string[]): CallSite[] {
  const pattern = new RegExp(`(?<![\\w$.])(${callees.join("|")})(?![\\w$])`, "g")
  const calls: CallSite[] = []
  let until = -1
  for (const found of masked.matchAll(pattern)) {
    if (found.index < until) continue
    let open = found.index + found[0].length
    while (SPACE.test(masked[open] ?? "")) open++
    if (masked[open] === "<") {
      open = typeArgumentsEnd(masked, open)
      if (open === -1) continue
      while (SPACE.test(masked[open] ?? "")) open++
    }
    if (masked[open] !== "(") continue
    const close = closing(masked, open)
    if (close === -1) continue
    if (isAccessor(masked, found.index, close)) continue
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
 * are all gone. A name outside `names`, a side-effect import and a `import type` stay. With `keepLines` the lines that follow
 * stay where they are.
 */
export function dropUnusedImports(source: string, names: ReadonlySet<string>, jsx: boolean, keepLines = false): string {
  if (!names.size) return source
  const masked = mask(source, { jsx })
  const imports = parseImports(source, masked)
  const code = masked.split("")
  for (const statement of imports)
    for (let i = statement.start; i < statement.end; i++) if (code[i] !== "\n") code[i] = " "
  const body = code.join("")
  const used = (name: string) => new RegExp(`(?<![\\w$.])${name.replace(/\$/g, "\\$")}(?![\\w$])`).test(body)
  const edits: Edit[] = []
  const replace = (start: number, end: number, text: string) =>
    edits.push({ start, end, text: keepLines ? text + source.slice(start, end).replace(/[^\n]/g, "") : text })
  for (const statement of imports) {
    if (!statement.clause || statement.typeOnly || !statement.bindings.length) continue
    const kept = statement.bindings.filter(
      (binding) => binding.typeOnly || !names.has(binding.local) || used(binding.local),
    )
    if (kept.length === statement.bindings.length) continue
    if (!kept.length) replace(statement.start, statement.end, "")
    else replace(statement.clause.start, statement.clause.end, rebuildClause(kept))
  }
  return applyEdits(source, edits)
}

/** The identifiers in `text`, as a set. */
export function identifiers(text: string): Set<string> {
  return new Set(text.match(/[A-Za-z_$][\w$]*/g))
}

const escapeSource = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&")

/** The end of the opening tag that starts at `from` (after its name) and whether it closes itself, or `undefined` when it never ends. */
export function openingTag(source: string, from: number): { end: number; selfClosing: boolean } | undefined {
  let depth = 0
  let quote = ""
  for (let i = from; i < source.length; i++) {
    const char = source[i]!
    if (quote) {
      if (char === "\\" && depth > 0) i++
      else if (char === quote) quote = ""
    } else if (char === '"' || char === "'" || (char === "`" && depth > 0)) quote = char
    else if (char === "{") depth++
    else if (char === "}") depth--
    else if (char === ">" && depth === 0) return { end: i + 1, selfClosing: source[i - 1] === "/" }
  }
  return undefined
}

/** The text between `<Name …>` and its closing tag, as offsets, or `undefined` for a self-closing or unbalanced element. */
export function bodyOf(source: string, name: string, from: number): { start: number; end: number } | undefined {
  const open = openingTag(source, from + name.length + 1)
  if (!open || open.selfClosing) return undefined
  const tags = new RegExp(`<(/?)${escapeSource(name)}(?![\\w$.:-])`, "g")
  tags.lastIndex = open.end
  for (let depth = 1, found = tags.exec(source); found; found = tags.exec(source)) {
    if (found[1]) {
      if (--depth === 0) return { start: open.end, end: found.index }
    } else if (!openingTag(source, found.index + found[0].length)?.selfClosing) depth++
  }
  return undefined
}
