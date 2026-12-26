import { readdir, readFile, stat } from "node:fs/promises"
import { dirname, join, relative, resolve, sep } from "node:path"
import { applyEdits, closing, jsxOf, mask, members, parseImports, type Edit } from "../../build/source-scan.ts"
import { firstPartyKey } from "../../config/first-party.ts"
import { importName } from "../../config/imports.ts"
import { declares, insertImport, locateConfig } from "../config-edit.ts"
import { writeAtomically } from "../upgrade.ts"

/** A form the rewrite leaves as it is, with the line where it stands. */
export interface ConfigRow {
  file: string
  line: number
  reason: string
}

export interface ConfigChange {
  file: string
  /** `undefined` for a file the rewrite creates: the config of a folder that a config extends. */
  before: string | undefined
  after: string
}

export interface ConfigPlan {
  files: number
  changes: ConfigChange[]
  rows: ConfigRow[]
}

/** What a rewrite reads outside the file it rewrites. */
export interface ConfigHost {
  /** The specifier of the layer config that the folder or file `specifier`, written in the config `file`, names. */
  layer(file: string, specifier: string): string | undefined
  /** Why the layer `specifier`, written in the config `file`, cannot be called once rewritten; `undefined` when it can. */
  manual(file: string, specifier: string): string | undefined
  /** The key under which the module that `specifier` imports read its options before the tree. */
  moduleKey(file: string, specifier: string): string | undefined
}

const CONFIG_FILE = /^hamur\.config\.(?:[cm]?[jt]s|[jt]sx)$/
const SKIP = new Set(["node_modules", ".git", ".hamur", ".output", "dist"])
const OLD_KEYS = ["modules", "extends", "$development", "$production", "$test", "$env"]
const KEY = /^\s*(?:([A-Za-z_$][\w$]*)|(["'])( *)\2)\s*:/
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/
// The old blocks were exclusive: $test under NODE_ENV=test, else $development under dev, else $production whatever the mode.
const BLOCKS: Record<string, string> = {
  $development: "dev && !test",
  $production: "!dev && !test",
  $test: "test",
}

interface Member {
  start: number
  end: number
  key?: string
  value?: { start: number; end: number }
}

const lineOf = (source: string, at: number): number => source.slice(0, at).split("\n").length

function memberOf(source: string, masked: string, span: { start: number; end: number }): Member {
  const text = masked.slice(span.start, span.end)
  const match = KEY.exec(text)
  if (!match) return { ...span }
  const at = span.start + text.search(/\S/)
  const key = match[1] ?? source.slice(at + 1, at + 1 + match[3]!.length)
  const from = span.start + match[0].length
  const start = from + masked.slice(from, span.end).search(/\S|$/)
  const end = span.start + text.trimEnd().length
  return { ...span, key, value: { start, end } }
}

function objectMembers(source: string, masked: string, value: { start: number; end: number }): Member[] | undefined {
  if (masked[value.start] !== "{") return undefined
  const close = closing(masked, value.start)
  if (close === -1 || close + 1 !== value.end) return undefined
  return members(masked, value.start, close).map((span) => memberOf(source, masked, span))
}

function stringValue(source: string, masked: string, span: { start: number; end: number }): string | undefined {
  const text = source.slice(span.start, span.end).trim()
  const quote = text[0]
  if ((quote !== '"' && quote !== "'") || text.at(-1) !== quote || text.length < 2) return undefined
  const inner = text.slice(1, -1)
  return inner.includes(quote) || inner.includes("\\") ? undefined : inner
}

const trimmed = (source: string, span: { start: number; end: number }): string =>
  source.slice(span.start, span.end).trim()

const indentAt = (source: string, at: number): string =>
  /^[ \t]*/.exec(source.slice(source.lastIndexOf("\n", at - 1) + 1))![0]

/** The relative strings of the `extends` list of `source`, for the files a rewrite makes callable. */
export function extendsOf(file: string, source: string): string[] {
  const masked = mask(source, { jsx: jsxOf(file) })
  const found = locateConfig(masked)
  if ("reason" in found) return []
  for (const span of members(masked, found.open, found.close)) {
    const member = memberOf(source, masked, span)
    if (member.key !== "extends" || !member.value || masked[member.value.start] !== "[") continue
    const close = closing(masked, member.value.start)
    if (close === -1) return []
    return members(masked, member.value.start, close)
      .map((entry) => stringValue(source, masked, entry))
      .filter((value): value is string => value !== undefined)
  }
  return []
}

interface Context {
  file: string
  source: string
  masked: string
  jsx: boolean
  host: ConfigHost
  rows: ConfigRow[]
  imports: ReturnType<typeof parseImports>
  added: Array<{ name: string; specifier: string }>
  taken: Set<string>
  /** The indentation of one level, read from the config's first member. */
  unit: string
}

/** Whether a line of the masked `code` ends inside the text of a template literal, whose lines are part of its value. */
function multilineTemplate(code: string): boolean {
  const stack: number[] = []
  for (let i = 0; i < code.length; i++) {
    const char = code[i]
    const top = stack.at(-1)
    if (top === -1) {
      if (char === "`") stack.pop()
      else if (char === "\n") return true
      else if (char === "$" && code[i + 1] === "{") {
        stack.push(0)
        i++
      }
    } else if (char === "`") stack.push(-1)
    else if (top !== undefined && char === "{") stack[stack.length - 1]++
    else if (top !== undefined && char === "}") {
      if (top === 0) stack.pop()
      else stack[stack.length - 1]--
    }
  }
  return false
}

/** The text of `span` with its lines moved from their own indentation to `depth` levels; a template literal's lines are kept as written. */
function placed(context: Context, span: { start: number; end: number }, depth: number): string {
  const text = trimmed(context.source, span)
  const masked = context.masked.slice(span.start, span.end)
  if (!text.includes("\n") || multilineTemplate(masked)) return text
  const from = indentAt(context.source, span.start + masked.search(/\S/))
  const to = context.unit.repeat(depth)
  return text
    .split("\n")
    .map((line, index) => (index > 0 && line.startsWith(from) ? to + line.slice(from.length) : line))
    .join("\n")
}

function row(context: Context, at: number, reason: string): void {
  context.rows.push({ file: context.file, line: lineOf(context.source, at), reason })
}

/** The closing `]` of `value` when it is one array literal and nothing more, else -1. */
function arrayClose(masked: string, value: { start: number; end: number }): number {
  if (masked[value.start] !== "[") return -1
  const close = closing(masked, value.start)
  return close !== -1 && masked.slice(close + 1, value.end).trim() === "" ? close : -1
}

function bind(context: Context, wanted: string, specifier: string): string {
  const known = context.added.find((item) => item.specifier === specifier)
  if (known) return known.name
  let name = wanted
  for (let n = 2; declares(context.masked, name) || context.taken.has(name); n++) name = wanted + n
  context.taken.add(name)
  context.added.push({ name, specifier })
  return name
}

function specifierOf(context: Context, local: string): string | undefined {
  for (const statement of context.imports)
    if (statement.bindings.some((binding) => binding.kind === "default" && binding.local === local))
      return statement.specifier
  return undefined
}

const keyOf = (context: Context, specifier: string | undefined): string | undefined =>
  specifier === undefined ? undefined : (firstPartyKey(specifier) ?? context.host.moduleKey(context.file, specifier))

interface Entry {
  /** What a use is written as when it is not a call of an imported name. */
  raw?: string
  name?: string
  argument?: string
  key?: string
  /** The option keys its options set so far, with their values; `open` when they may set keys not listed. */
  known?: Known
}

interface Known {
  values: Map<string, string[]>
  open: boolean
}

const callText = (entry: Entry): string => entry.raw ?? entry.name + "(" + (entry.argument ?? "") + ")"

function entryOf(context: Context, span: { start: number; end: number }): Entry {
  const { source, masked } = context
  const text = placed(context, span, 2)
  if (/^fromVite\s*\(/.test(text)) return { raw: text }
  const at = span.start + masked.slice(span.start, span.end).search(/\S/)
  if (text.startsWith("...")) {
    row(context, at, "a spread in modules; its entries are not called")
    return { raw: text }
  }
  let target: { start: number; end: number } = span
  let options: string | undefined
  if (masked[at] === "[") {
    const close = closing(masked, at)
    const parts = close === -1 ? [] : members(masked, at, close)
    if (parts.length < 1 || parts.length > 2) {
      row(context, at, "a modules entry that is not [module, options]; call it by hand")
      return { raw: text }
    }
    target = parts[0]!
    if (parts[1]) options = placed(context, parts[1], 2)
  }
  const name = trimmed(source, target)
  const string = stringValue(source, masked, target)
  if (string !== undefined)
    return { name: bind(context, importName(string), string), argument: options, key: keyOf(context, string) }
  if (!IDENTIFIER.test(name)) {
    row(context, at, "a modules entry that is not an imported name; call it by hand")
    return { raw: text }
  }
  return { name, argument: options, key: keyOf(context, specifierOf(context, name)) }
}

interface Part {
  text: string
  key?: string
  value: string
  /** Where the member starts in the text. */
  at: number
}

const parts = (context: Context, text: string): Part[] | undefined => {
  const m = mask(text, { jsx: context.jsx })
  if (m[0] !== "{" || closing(m, 0) !== m.length - 1) return undefined
  const found = members(m, 0, m.length - 1).map((span): Part => {
    const masked = m.slice(span.start, span.end)
    const match = KEY.exec(masked)
    const shorthand = IDENTIFIER.test(masked.trim()) ? masked.trim() : undefined
    return {
      text: text.slice(span.start, span.end).trim(),
      key: match?.[1] ?? shorthand,
      value: match ? text.slice(span.start + match[0].length, span.end).trim() : (shorthand ?? ""),
      at: span.start + masked.search(/\S/),
    }
  })
  return found.some((item) => item.text.startsWith("...") || item.key === undefined) ? undefined : found
}

/** Whether the value written as `text` may be an object, which the old blocks merged key by key and a spread replaces. */
function objectLike(context: Context, text: string): boolean {
  if (/^(?:"[^"\\\n]*"|'[^'\\\n]*'|-?\d[\w.]*|true|false|null|undefined)$/.test(text)) return false
  if (text[0] !== "[") return true
  const m = mask(text, { jsx: context.jsx })
  return closing(m, 0) !== m.length - 1
}

/** Whether replacing `before` with `after` gives what merging `after` over it gave: every key `before` sets, `after` sets as well. */
function covers(context: Context, before: string, after: string): boolean {
  if (!objectLike(context, before) || !objectLike(context, after)) return true
  const old = parts(context, before)
  const next = parts(context, after)
  if (!old || !next) return false
  return old.every((item) => {
    const same = next.find((part) => part.key === item.key)
    return same !== undefined && covers(context, item.value, same.value)
  })
}

/** Whether a block's `value` for `key` (any key when `undefined`) replaces an object `known` holds. */
function clashes(context: Context, known: Known, key: string | undefined, value: string): boolean {
  if (!objectLike(context, value)) return false
  if (known.open) return true
  const values = key === undefined ? [...known.values.values()].flat() : (known.values.get(key) ?? [])
  return values.some((text) => !covers(context, text, value))
}

function knownOf(context: Context, entry: Entry): Known {
  if (entry.known) return entry.known
  const own = entry.argument === undefined ? [] : parts(context, entry.argument)
  entry.known = {
    values: new Map((own ?? []).map((item) => [item.key!, [item.value]])),
    open: own === undefined,
  }
  return entry.known
}

const MERGE = "the block's value replaces it as a whole; merge its nested keys by hand"

/** The options of `entry` and the value of its key, one object: the entry's own first. */
function mergedOptions(context: Context, entry: Entry, value: string, at: number): string {
  if (entry.argument === undefined) return value
  const pair = parts(context, entry.argument)
  const rest = parts(context, value)
  if (pair && rest) {
    const taken = new Set(pair.map((item) => item.key))
    if (!rest.some((item) => taken.has(item.key)))
      return "{ " + [...pair, ...rest].map((item) => item.text).join(", ") + " }"
    row(
      context,
      at,
      "the pair and the key of a module set the same option; the pair's value is used, merge any nested keys by hand",
    )
  }
  return "{ ..." + value + ", ..." + entry.argument + " }"
}

/** The options of `entry` with `value` applied where `condition` holds. */
function conditionalOptions(context: Context, entry: Entry, condition: string, value: string): string {
  const added = "..." + "(" + condition + " ? " + value + " : {})"
  if (entry.argument === undefined) return "{ " + added + " }"
  const own = parts(context, entry.argument)
  return own
    ? "{ " + [...own.map((item) => item.text), added].join(", ") + " }"
    : "{ ..." + entry.argument + ", " + added + " }"
}

/** `source` with the config in the module tree form, or as it was; the rows are what it left. */
export function rewriteConfig(
  file: string,
  source: string,
  options: { layer: boolean; host: ConfigHost },
): { text: string; rows: ConfigRow[] } {
  const jsx = jsxOf(file)
  const masked = mask(source, { jsx })
  const rows: ConfigRow[] = []
  const located = locateConfig(masked)
  const oldForm = OLD_KEYS.some((key) => new RegExp("(?<![\\w$.])" + key.replace("$", "\\$") + "\\s*:").test(masked))
  if ("reason" in located) {
    if (oldForm || options.layer)
      rows.push({
        file,
        line: lineOf(source, Math.max(0, masked.search(/export\s+default/))),
        reason: located.reason + "; rewrite it by hand",
      })
    return { text: source, rows }
  }
  const spans = members(masked, located.open, located.close).map((span) => memberOf(source, masked, span))
  const context: Context = {
    file,
    source,
    masked,
    jsx,
    host: options.host,
    rows,
    imports: parseImports(source, masked),
    added: [],
    taken: new Set(),
    unit: "  ",
  }
  const first = spans[0]
  if (first) {
    const at = first.start + masked.slice(first.start, first.end).search(/\S/)
    if (masked.slice(located.open + 1, at).includes("\n")) context.unit = indentAt(source, at) || "  "
  }
  const wrap = !located.fn
  const hasOld = spans.some((m) => m.key !== undefined && OLD_KEYS.includes(m.key))
  if (!hasOld && !wrap) return { text: source, rows }
  if (located.plain && !/^\s*;?\s*$/.test(masked.slice(located.close + 1).split("\n")[0]!))
    row(context, located.close, "the object is followed by more code; wrap it in defineConfig by hand")

  const consumed = new Set<Member>()
  const layers: string[] = []
  const calls: Entry[] = []
  let firstOld = -1
  const useMember = spans.find((m) => m.key === "use")
  if (useMember && hasOld) {
    row(
      context,
      useMember.start + masked.slice(useMember.start, useMember.end).search(/\S/),
      "the config has use already; move modules and extends into it by hand",
    )
    return { text: source, rows }
  }

  spans.forEach((m, index) => {
    if (m.key === "extends" || m.key === "modules") firstOld = firstOld === -1 ? index : firstOld
  })

  for (const m of spans) {
    if (m.key !== "extends" || !m.value) continue
    const at = m.start + masked.slice(m.start, m.end).search(/\S/)
    const close = arrayClose(masked, m.value)
    if (close === -1) {
      row(context, at, "extends is not an array literal; rewrite it by hand")
      continue
    }
    consumed.add(m)
    for (const entry of members(masked, m.value.start, close)) {
      const string = stringValue(source, masked, entry)
      const entryAt = entry.start + masked.slice(entry.start, entry.end).search(/\S/)
      if (string === undefined) {
        row(context, entryAt, "an extends entry that is not a string; import the layer and call it by hand")
        layers.push(placed(context, entry, 2))
        continue
      }
      const manual = options.host.manual(file, string)
      if (manual !== undefined) {
        row(
          context,
          entryAt,
          "the layer " + JSON.stringify(string) + " " + manual + "; import it and add it to use by hand",
        )
        continue
      }
      const specifier = options.host.layer(file, string)
      if (specifier === undefined)
        row(context, entryAt, "the layer " + JSON.stringify(string) + " has no hamur.config file")
      const from = specifier ?? (string.startsWith(".") ? string.replace(/\/$/, "") + "/hamur.config.ts" : string)
      const base = string.startsWith(".") ? importName(string.replace(/\/$/, "").split("/").pop()!) : importName(string)
      layers.push(bind(context, base === "hamurConfig" ? "layer" : base, from) + "()")
    }
  }

  const modules = spans.find((m) => m.key === "modules")
  if (modules?.value) {
    const at = modules.start + masked.slice(modules.start, modules.end).search(/\S/)
    const close = arrayClose(masked, modules.value)
    if (close === -1) row(context, at, "modules is not an array literal; rewrite it by hand")
    else {
      consumed.add(modules)
      for (const span of members(masked, modules.value.start, close)) {
        const entry = entryOf(context, span)
        if (entry.key !== undefined) {
          const option = spans.find((m) => m.key === entry.key && m.value && !consumed.has(m))
          if (option && !OLD_KEYS.includes(option.key!)) {
            const at = option.start + masked.slice(option.start, option.end).search(/\S/)
            entry.argument = mergedOptions(context, entry, placed(context, option.value!, 2), at)
            consumed.add(option)
          }
        }
        calls.push(entry)
      }
    }
  }

  const conditions = new Set<string>()
  const tail: string[] = []
  const blocks = ["$development", "$production", "$test", "$env"]
  const own = spans.filter((item) => !consumed.has(item) && !(item.key && blocks.includes(item.key)))
  const base: Known = {
    values: new Map(own.flatMap((item) => (item.key && item.value ? [[item.key, [trimmed(source, item.value)]]] : []))),
    open: own.some((item) => !item.key),
  }
  const pending: Array<() => void> = []
  const record = (known: Known, key: string | undefined, value: string): void => {
    pending.push(() => {
      if (key === undefined) known.open = true
      else known.values.set(key, [...(known.values.get(key) ?? []), value])
    })
  }
  const startOf = (item: { start: number; end: number }): number =>
    item.start + masked.slice(item.start, item.end).search(/\S/)
  const apply = (condition: string, body: Member[]): void => {
    const code = condition.replace(/"(?:[^"\\]|\\.)*"/g, '""')
    for (const name of ["dev", "test", "mode"]) if (new RegExp("\\b" + name + "\\b").test(code)) conditions.add(name)
    const rest: Member[] = []
    for (const item of body) {
      const entry =
        item.key !== undefined && item.value ? calls.find((call) => call.key === item.key && call.name) : undefined
      if (!entry) {
        rest.push(item)
        continue
      }
      const value = placed(context, item.value!, 2)
      const known = knownOf(context, entry)
      const given = parts(context, value)
      if (!given) {
        if (clashes(context, known, undefined, value))
          row(context, startOf(item), item.key + " is set by a block and outside it; " + MERGE)
        record(known, undefined, value)
      } else
        for (const part of given) {
          if (clashes(context, known, part.key, part.value))
            row(
              context,
              item.value!.start + part.at,
              item.key + "." + part.key + " is set by a block and outside it; " + MERGE,
            )
          record(known, part.key, part.value)
        }
      entry.argument = conditionalOptions(context, entry, condition, value)
    }
    for (const item of rest) {
      const value = item.value ? trimmed(source, item.value) : trimmed(source, item)
      if (clashes(context, base, item.key, value))
        row(context, startOf(item), (item.key ?? "a spread") + " is set by a block and outside it; " + MERGE)
      record(base, item.key, value)
    }
    if (rest.length)
      tail.push("...(" + condition + " ? { " + rest.map((item) => placed(context, item, 1)).join(", ") + " } : {})")
  }
  /** The members of the block `m`, or `undefined` after a row when it cannot be rewritten. */
  const blockOf = (m: Member): Member[] | undefined => {
    const inner = m.value ? objectMembers(source, masked, m.value) : undefined
    if (!inner) {
      row(context, startOf(m), m.key + " is not an object literal; rewrite it by hand")
      return undefined
    }
    const inside = inner.find((item) => item.key !== undefined && (OLD_KEYS.includes(item.key) || item.key === "dev"))
    if (inside) {
      row(context, startOf(inside), m.key + " holds " + inside.key + "; rewrite it by hand")
      return undefined
    }
    consumed.add(m)
    return inner
  }
  const parameters = located.fn ? masked.slice(masked.lastIndexOf("defineConfig", located.open), located.open) : ""
  /** Whether the config function binds every name `condition` reads, after a row for the block `m` when it does not. */
  const takes = (m: Member, condition: string): boolean => {
    if (!located.fn) return true
    const missing = ["mode", "dev", "test"].filter(
      (name) =>
        new RegExp("\\b" + name + "\\b").test(condition) &&
        !new RegExp("[{,]\\s*" + name + "\\s*(?=[,}=])").test(parameters),
    )
    if (!missing.length) return true
    const names = missing.join(" and ")
    row(context, startOf(m), "the config function does not take " + names + "; move " + m.key + " by hand")
    return false
  }
  for (const m of spans) {
    if (!m.key || !(m.key in BLOCKS) || !m.value || !takes(m, BLOCKS[m.key]!)) continue
    const inner = blockOf(m)
    if (inner) apply(BLOCKS[m.key]!, inner)
  }
  // The kind blocks exclude each other, an $env block applies over one of them: it is checked against them, and written after them.
  for (const run of pending.splice(0)) run()
  for (const m of spans) {
    if (m.key !== "$env" || !m.value || !takes(m, "mode")) continue
    const inner = blockOf(m)
    for (const item of inner ?? []) {
      const envInner = item.key && item.value ? objectMembers(source, masked, item.value) : undefined
      if (!envInner) {
        row(context, startOf(item), "an entry of $env that is not an object literal; rewrite it by hand")
        continue
      }
      apply("mode === " + JSON.stringify(item.key), envInner)
    }
  }

  const useList = [...layers, ...calls.map(callText)]
  const useText = (): string =>
    useList.some((item) => item.includes("\n")) || useList.join(", ").length > 90
      ? "use: [\n" + useList.map((item) => context.unit.repeat(2) + item).join(",\n") + ",\n" + context.unit + "]"
      : "use: [" + useList.join(", ") + "]"
  const pieces: string[] = []
  spans.forEach((m, index) => {
    if (index === firstOld && useList.length) pieces.push(useText())
    if (!consumed.has(m)) pieces.push(trimmed(source, m))
  })
  pieces.push(...tail)
  if (firstOld === -1 && useList.length) pieces.unshift(useText())

  const names = ["mode", "dev", "test"].filter((name) => conditions.has(name))
  const flat =
    !source.slice(located.open, located.close + 1).includes("\n") &&
    pieces.every((part) => !part.includes("\n")) &&
    pieces.join(", ").length < 100
  const body = !hasOld
    ? source.slice(located.open, located.close + 1)
    : !pieces.length
      ? "{}"
      : flat
        ? "{ " + pieces.join(", ") + " }"
        : "{\n" + pieces.map((part) => context.unit + part).join(",\n") + ",\n}"
  const needsCall = located.plain
  let literal = body
  if (!located.fn) literal = (names.length ? "({ " + names.join(", ") + " })" : "()") + " => (" + body + ")"
  if (needsCall) literal = "defineConfig(" + literal + ")"
  const edits: Edit[] = [{ start: located.open, end: located.close + 1, text: literal }]
  let text = applyEdits(source, edits)

  const existing = context.imports.find(
    (statement) =>
      statement.specifier === "hamur" && statement.bindings.some((binding) => binding.local === "defineConfig"),
  )
  const lines: Array<(quote: string, semi: string) => string> = []
  if (needsCall && !existing)
    lines.push((quote, semi) => "import { defineConfig } from " + quote + "hamur" + quote + semi)
  for (const item of context.added)
    lines.push((quote, semi) => "import " + item.name + " from " + quote + item.specifier + quote + semi)
  for (const line of lines) text = insertImport(text, jsx, line)
  return { text, rows }
}

async function configFiles(root: string): Promise<string[]> {
  const found: string[] = []
  const walk = async (dir: string): Promise<void> => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (!SKIP.has(entry.name)) await walk(join(dir, entry.name))
      } else if (entry.isFile() && CONFIG_FILE.test(entry.name)) found.push(join(dir, entry.name))
    }
  }
  await walk(root)
  return found.sort()
}

type Host = ConfigHost & {
  keys: Map<string, string | undefined>
  layers: Map<string, string | undefined>
  manuals: Map<string, string>
}

function hostOf(): Host {
  const keys = new Map<string, string | undefined>()
  const layers = new Map<string, string | undefined>()
  const manuals = new Map<string, string>()
  return {
    keys,
    layers,
    manuals,
    layer: (file, specifier) => layers.get(file + "\0" + specifier),
    manual: (file, specifier) => manuals.get(file + "\0" + specifier),
    moduleKey: (file, specifier) =>
      specifier.startsWith(".") ? keys.get(resolve(dirname(file), specifier)) : undefined,
  }
}

const EXTENSIONS = ["", ".ts", ".tsx", ".mts", ".js", ".mjs", "/index.ts", "/index.js"]

async function localFile(from: string, specifier: string): Promise<string | undefined> {
  const base = resolve(dirname(from), specifier)
  for (const extension of EXTENSIONS) {
    const info = await stat(base + extension).catch(() => undefined)
    if (info?.isFile()) return base + extension
  }
  return undefined
}

const NEW_LAYER = 'import { defineConfig } from "hamur"\n\nexport default defineConfig(() => ({}))\n'

/** The specifier of the config of the layer `specifier`; a folder without one gets `hamur.config.ts`, returned in `created`. */
async function layerFile(from: string, specifier: string, created: Map<string, string>): Promise<string | undefined> {
  if (!specifier.startsWith(".")) return undefined
  const base = resolve(dirname(from), specifier)
  const info = await stat(base).catch(() => undefined)
  if (info?.isFile()) return specifier
  if (!info?.isDirectory()) return undefined
  for (const name of (await readdir(base)).sort())
    if (CONFIG_FILE.test(name)) return specifier.replace(/\/$/, "") + "/" + name
  created.set(join(base, "hamur.config.ts"), NEW_LAYER)
  return specifier.replace(/\/$/, "") + "/hamur.config.ts"
}

/** Whether `text` exports a config that can be called: `defineConfig` of a function. */
function exportsCallable(file: string, text: string): boolean {
  const found = locateConfig(mask(text, { jsx: jsxOf(file) }))
  return !("reason" in found) && found.fn
}

/** The key `meta.configKey` of a local module's file, else its `meta.name`; read as text. */
async function localKey(file: string): Promise<string | undefined> {
  const text = await readFile(file, "utf8").catch(() => "")
  const key = /configKey\s*:\s*["']([^"']+)["']/.exec(text)?.[1]
  return key ?? /meta\s*:\s*\{[^}]*?\bname\s*:\s*["']([^"']+)["']/.exec(text)?.[1]
}

/** Every `hamur.config.*` below `root` in the module tree form. */
export async function planConfigs(root: string): Promise<ConfigPlan> {
  const files = await configFiles(root)
  const sources = new Map<string, string>()
  for (const file of files) sources.set(file, await readFile(file, "utf8"))
  const host = hostOf()
  const callable = new Set<string>()
  const created = new Map<string, string>()
  const named: Array<{ key: string; path: string }> = []
  for (const file of files) {
    const source = sources.get(file)!
    for (const specifier of extendsOf(file, source)) {
      const found = await layerFile(file, specifier, created)
      host.layers.set(file + "\0" + specifier, found)
      if (!found) continue
      callable.add(resolve(dirname(file), found))
      named.push({ key: file + "\0" + specifier, path: resolve(dirname(file), found) })
    }
    const masked = mask(source, { jsx: jsxOf(file) })
    for (const statement of parseImports(source, masked)) {
      if (!statement.specifier.startsWith(".")) continue
      const local = await localFile(file, statement.specifier)
      if (local) host.keys.set(resolve(dirname(file), statement.specifier), await localKey(local))
    }
  }
  const alone: ConfigHost = { ...host, manual: () => undefined }
  for (const { key, path } of named) {
    if (created.has(path)) continue
    const source = sources.get(path)
    if (source !== undefined) {
      if (!exportsCallable(path, rewriteConfig(path, source, { layer: true, host: alone }).text))
        host.manuals.set(key, "is not rewritten to defineConfig")
    } else if (!exportsCallable(path, await readFile(path, "utf8").catch(() => "")))
      host.manuals.set(
        key,
        "is in " +
          relative(root, path).split(sep).join("/") +
          ", which the rewrite does not walk, and it does not export defineConfig",
      )
  }
  const changes: ConfigChange[] = []
  const rows: ConfigRow[] = []
  for (const file of files) {
    const before = sources.get(file)!
    const shown = relative(root, file).split(sep).join("/")
    const result = rewriteConfig(file, before, { layer: callable.has(file), host })
    rows.push(...result.rows.map((item) => ({ ...item, file: shown })))
    if (result.text !== before) changes.push({ file, before, after: result.text })
  }
  for (const [file, text] of created) changes.push({ file, before: undefined, after: text })
  return { files: files.length, changes, rows }
}

/** Writes the changes of `plan`; the files that changed since they were read are returned, and left as they are. */
export async function writeConfigs(plan: ConfigPlan): Promise<string[]> {
  const stale: string[] = []
  for (const change of plan.changes) {
    if (change.before === undefined) {
      if (await Bun.file(change.file).exists()) stale.push(change.file)
      else await Bun.write(change.file, change.after)
    } else if (!(await writeAtomically(change.file, change.before, change.after))) stale.push(change.file)
  }
  return stale
}
