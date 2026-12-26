export interface IgnoreRule {
  negated: boolean
  directoryOnly: boolean
  test: RegExp
}

const escapeChar = (char: string) => char.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")

function closingBrace(glob: string, open: number): number {
  let depth = 0
  for (let i = open; i < glob.length; i++) {
    const char = glob[i]
    if (char === "\\") i++
    else if (char === "{") depth++
    else if (char === "}" && --depth === 0) return i
  }
  return -1
}

function alternatives(body: string): string[] {
  const parts: string[] = []
  let depth = 0
  let from = 0
  for (let i = 0; i < body.length; i++) {
    const char = body[i]
    if (char === "\\") i++
    else if (char === "{") depth++
    else if (char === "}") depth--
    else if (char === "," && depth === 0) {
      parts.push(body.slice(from, i))
      from = i + 1
    }
  }
  parts.push(body.slice(from))
  return parts
}

function characterClass(glob: string, open: number): { source: string; end: number } | undefined {
  let i = open + 1
  const negated = glob[i] === "!" || glob[i] === "^"
  if (negated) i++
  const start = i
  for (; i < glob.length; i++) {
    if (glob[i] === "]" && i > start) break
    if (glob[i] === "\\") i++
  }
  if (i >= glob.length) return undefined
  const body = glob.slice(start, i).replace(/[\\^\]]/g, "\\$&")
  return { source: `(?!/)[${negated ? "^" : ""}${body}]`, end: i }
}

function translate(glob: string): string {
  let source = ""
  for (let i = 0; i < glob.length; i++) {
    const char = glob[i]!
    if (char === "\\" && i + 1 < glob.length) {
      source += escapeChar(glob[++i]!)
    } else if (char === "*") {
      let stars = 1
      while (glob[i + stars] === "*") stars++
      const before = i === 0 || glob[i - 1] === "/"
      const after = glob[i + stars]
      if (stars > 1 && before && after === "/") {
        source += "(?:.*/)?"
        i += stars
      } else if (stars > 1 && before && after === undefined) {
        source += ".*"
        i += stars - 1
      } else {
        source += "[^/]*"
        i += stars - 1
      }
    } else if (char === "?") {
      source += "[^/]"
    } else if (char === "{") {
      const close = closingBrace(glob, i)
      if (close === -1) {
        source += "\\{"
      } else {
        source += `(?:${alternatives(glob.slice(i + 1, close))
          .map(translate)
          .join("|")})`
        i = close
      }
    } else if (char === "[") {
      const set = characterClass(glob, i)
      if (!set) source += "\\["
      else {
        source += set.source
        i = set.end
      }
    } else {
      source += escapeChar(char)
    }
  }
  return source
}

/** A path relative to a root, with `/`, as a RegExp: `**` any folders, `*` and `?` inside a segment, `{a,b}`, `[abc]`, `\` escapes. */
export function globToRegExp(glob: string): RegExp {
  return new RegExp(`^${translate(glob)}$`)
}

export type RuleSyntax = "glob" | "gitignore"

/**
 * One line of an ignore list. `gitignore` reads comments, `\#` and `\!`, trailing spaces, and a pattern without a slash matches at
 * any depth; `glob` is always from the root. Both read a leading `!` as negation, a leading `/` as the root and a trailing `/` as folders only.
 * `undefined` for a blank or comment line.
 */
export function parseRule(line: string, syntax: RuleSyntax): IgnoreRule | undefined {
  let text = syntax === "gitignore" ? line.replace(/(?<!\\)\s+$/, "") : line
  if (text === "" || (syntax === "gitignore" && text.startsWith("#"))) return undefined
  const negated = text.startsWith("!")
  if (negated) text = text.slice(1)
  const directoryOnly = text.endsWith("/") && !text.endsWith("\\/")
  if (directoryOnly) text = text.slice(0, -1)
  const rooted = text.startsWith("/")
  if (rooted) text = text.slice(1)
  if (text === "") return undefined
  const anchored = rooted || syntax === "glob" || text.includes("/")
  return { negated, directoryOnly, test: globToRegExp(anchored ? text : `**/${text}`) }
}

export function parseRules(lines: readonly string[], syntax: RuleSyntax): IgnoreRule[] {
  return lines.flatMap((line) => parseRule(line, syntax) ?? [])
}

/** True when the last rule that matches the path or one of its folders ignores it; a folder that is ignored hides everything below it. */
export function matchRules(rules: readonly IgnoreRule[], path: string, directory = false): boolean {
  const segments = path.split("/").filter(Boolean)
  for (let length = 1; length <= segments.length; length++) {
    const prefix = segments.slice(0, length).join("/")
    const isFolder = length < segments.length || directory
    let ignored = false
    for (const rule of rules) {
      if (rule.directoryOnly && !isFolder) continue
      if (rule.test.test(prefix)) ignored = !rule.negated
    }
    if (ignored) return true
  }
  return false
}
