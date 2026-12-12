import { bodyOf, closing, findCalls, mask, members, openingTag, parseImports } from "../build/source-scan.ts"

export interface IslandUsesOptions {
  /** The package `Island` (`"markup"`) or `island` (`"call"`) is imported from: `@hamur/adapter-react`. */
  adapter: string
  /** `<Island component={X} on="only" />` (react, preact, solid) or `island(X, props, { on: "only" })` (html). */
  syntax: "markup" | "call"
  bindings: readonly string[]
}

/**
 * An occurrence of a binding that keeps its island on the server: `renders` for an `Island` the server renders (another
 * literal `on`, or children), `on` for an `on` the build cannot read, `spread` for an `Island` with a spread, `value` for any
 * other occurrence, `unused` for a binding with none.
 */
export interface KeptUse {
  binding: string
  offset: number
  kind: "renders" | "on" | "spread" | "value" | "unused"
  /** For `on`: the text that sets it, `on={cond ? "only" : "load"}`. */
  on?: string
}

interface Use {
  component: { start: number; end: number } | undefined
  /** `undefined` when the `Island` renders on the browser alone. */
  kept: Omit<KeptUse, "binding" | "offset"> | undefined
}

const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&")
const ONLY = /^(["'`])only\1$/
const LITERAL = /^(?:(["'`])[^"'`$]*\1|\{[\s\S]*\})$/
const SPACE = /\s/

/** The literal value an `on` text holds: `only`, another literal, or one the build cannot read. */
function onOf(text: string): "only" | "other" | "unread" {
  const value = text.trim()
  if (ONLY.test(value)) return "only"
  return LITERAL.test(value) ? "other" : "unread"
}

/** The `Island`s of markup: each one's `component` expression and what its other attributes and children say. */
function markupUses(source: string, masked: string, names: readonly string[]): Use[] {
  const uses: Use[] = []
  for (const found of masked.matchAll(new RegExp(`<(${names.map(escape).join("|")})(?![\\w$.:-])`, "g"))) {
    const from = found.index + found[0].length
    const tag = openingTag(masked, from)
    if (!tag) continue
    const end = tag.end - (tag.selfClosing ? 2 : 1)
    let component: Use["component"]
    let on: { text: string; value: "only" | "other" | "unread" } | undefined
    let spread = false
    let unread = false
    for (let i = from; i < end;) {
      if (SPACE.test(masked[i]!)) {
        i++
        continue
      }
      if (masked[i] === "{") {
        const close = closing(masked, i)
        if (close === -1) {
          unread = true
          break
        }
        spread = true
        i = close + 1
        continue
      }
      const name = /^[\w$:.-]+/.exec(masked.slice(i, end))?.[0]
      if (!name) {
        unread = true
        break
      }
      const nameAt = i
      i += name.length
      while (i < end && SPACE.test(masked[i]!)) i++
      if (masked[i] !== "=") continue
      i++
      while (i < end && SPACE.test(masked[i]!)) i++
      const quote = masked[i]
      let value: { start: number; end: number; expression: boolean }
      if (quote === '"' || quote === "'") {
        const close = masked.indexOf(quote, i + 1)
        if (close === -1 || close >= end) {
          unread = true
          break
        }
        value = { start: i, end: close + 1, expression: false }
      } else if (quote === "{") {
        const close = closing(masked, i)
        if (close === -1) {
          unread = true
          break
        }
        value = { start: i + 1, end: close, expression: true }
      } else {
        unread = true
        break
      }
      i = value.expression ? value.end + 1 : value.end
      if (name === "component") component = value.expression ? { start: value.start, end: value.end } : undefined
      else if (name === "on")
        on = {
          text: source.slice(nameAt, i),
          value: onOf(source.slice(value.start, value.end)),
        }
    }
    const body = tag.selfClosing ? undefined : bodyOf(masked, found[1]!, found.index)
    const children = !tag.selfClosing && (!body || masked.slice(body.start, body.end).trim() !== "")
    uses.push({ component, kept: judged(on, spread || unread, children) })
  }
  return uses
}

/** The `island(X, props, options)` calls: each one's first argument and what its options say. */
function callUses(source: string, masked: string, names: readonly string[]): Use[] {
  const uses: Use[] = []
  for (const call of findCalls(masked, names.map(escape))) {
    const args = members(masked, call.open, call.close)
    const first = args[0]
    const component = first && !masked.slice(first.start, first.end).trim().startsWith("...") ? first : undefined
    const options = args[2]
    if (!options || args.slice(1).some((arg) => masked.slice(arg.start, arg.end).trim().startsWith("..."))) {
      uses.push({ component, kept: options ? { kind: "spread" } : { kind: "renders" } })
      continue
    }
    const text = masked.slice(options.start, options.end)
    const open = options.start + text.length - text.trimStart().length
    if (masked[open] !== "{" || closing(masked, open) !== options.start + text.trimEnd().length - 1) {
      uses.push({ component, kept: { kind: "on", on: source.slice(options.start, options.end).trim() } })
      continue
    }
    let on: { text: string; value: "only" | "other" | "unread" } | undefined
    let spread = false
    for (const member of members(masked, open, closing(masked, open))) {
      const part = masked.slice(member.start, member.end)
      const written = source.slice(member.start, member.end).trim()
      if (part.trim().startsWith("...")) {
        spread = true
        continue
      }
      const colon = part.indexOf(":")
      const key = source
        .slice(member.start, colon === -1 ? member.end : member.start + colon)
        .trim()
        .replace(/^(["'])(.*)\1$/, "$2")
      if (key !== "on") continue
      on =
        colon === -1
          ? { text: written, value: "unread" }
          : { text: written, value: onOf(source.slice(member.start + colon + 1, member.end)) }
    }
    uses.push({ component, kept: judged(on, spread, false) })
  }
  return uses
}

function judged(
  on: { text: string; value: "only" | "other" | "unread" } | undefined,
  spread: boolean,
  children: boolean,
): Use["kept"] {
  if (spread) return { kind: "spread" }
  if (!on || on.value === "other" || children) return { kind: "renders" }
  if (on.value === "unread") return { kind: "on", on: on.text }
  return undefined
}

/**
 * Each binding of `bindings` whose island the server renders, or may render, with the occurrence that says so; the others are
 * only. Every occurrence of a name counts, in a comment or a string too, but those of the import statements and of the
 * `const` a `import.meta.glob` call is bound to.
 */
export function islandUseReport(source: string, { adapter, syntax, bindings }: IslandUsesOptions): KeptUse[] {
  const jsx = syntax === "markup"
  const masked = mask(source, { jsx })
  const imports = parseImports(source, masked)
  const imported = syntax === "markup" ? "Island" : "island"
  const names = imports
    .filter((statement) => statement.specifier === adapter && !statement.typeOnly)
    .flatMap((statement) =>
      statement.bindings
        .filter((binding) => binding.kind === "named" && binding.imported === imported && !binding.typeOnly)
        .map((binding) => binding.local),
    )
  const excluded = imports.map(({ start, end }) => ({ start, end }))
  for (const found of masked.matchAll(
    /(?<![\w$.])(?<!\bexport\s+)const\s+([\w$]+)\s*(?::[^=;]*)?=\s*import\.meta\.glob(?![\w$])/g,
  )) {
    const start = found.index + found[0].indexOf(found[1]!, 5)
    excluded.push({ start, end: start + found[1]!.length })
  }
  const uses = names.length ? (jsx ? markupUses(source, masked, names) : callUses(source, masked, names)) : []
  const kept: KeptUse[] = []
  for (const binding of bindings) {
    let seen = false
    for (const found of source.matchAll(new RegExp(`(?<![\\w$])${escape(binding)}(?![\\w$])`, "g"))) {
      const offset = found.index
      if (excluded.some(({ start, end }) => offset >= start && offset < end)) continue
      seen = true
      const holders = uses.filter(({ component }) => component && offset >= component.start && offset < component.end)
      if (holders.some((use) => use.kept === undefined)) continue
      kept.push({ binding, offset, ...(holders.at(-1)?.kept ?? { kind: "value" }) })
    }
    if (!seen) kept.push({ binding, offset: 0, kind: "unused" })
  }
  return kept
}

/**
 * The bindings of `bindings` that `source` uses only as the `component` of an `Island` imported from `adapter`, with the
 * literal `on="only"` and no children: an island whose server bundle may hold its reference instead of its code. A spread,
 * an `on` the build cannot read or any other occurrence of the name, in a comment or a string too, keeps it out.
 */
export function onlyIslandUses(source: string, options: IslandUsesOptions): ReadonlySet<string> {
  const kept = new Set(islandUseReport(source, options).map(({ binding }) => binding))
  return new Set(options.bindings.filter((binding) => !kept.has(binding)))
}
