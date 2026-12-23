import { closing, findCalls, members } from "../../build/source-scan.ts"
import { importsOf } from "./engine.ts"
import type { FixResult, SourceFile } from "./types.ts"

const regExp = (name: string): string => name.replace(/\$/g, "\\$")

interface Key {
  name: string
  start: number
  end: number
  shorthand: boolean
  quote?: string
}

/** The key a member of an object literal writes: an identifier or a quoted name, with a value or as a shorthand. */
export function keyOf(file: SourceFile, member: { start: number; end: number }): Key | undefined {
  const { source, masked } = file
  const at = masked.slice(member.start, member.end).search(/\S/)
  if (at === -1) return undefined
  const start = member.start + at
  const first = masked[start]!
  let name: string
  let end: number
  let quote: string | undefined
  if (first === '"' || first === "'") {
    const close = masked.indexOf(first, start + 1)
    if (close === -1 || close >= member.end) return undefined
    name = source.slice(start + 1, close)
    end = close + 1
    quote = first
  } else {
    const word = /^[A-Za-z_$][\w$]*/.exec(masked.slice(start, member.end))
    if (!word) return undefined
    name = word[0]
    end = start + name.length
  }
  const rest = masked.slice(end, member.end)
  if (/^\s*:/.test(rest)) return { name, start, end, shorthand: false, quote }
  if (!quote && /^\s*$/.test(rest)) return { name, start, end, shorthand: true }
  return undefined
}

/** Each of `renames` (`from` to `to`) becomes the new key in the object literal that `createError(` takes as its first argument; a literal that has the new key too is left. */
function errorKeys(file: SourceFile, renames: Array<[from: string, to: string]>): FixResult {
  const result: FixResult = { edits: [], left: [] }
  const { masked } = file
  for (const range of file.code) {
    for (const call of findCalls(masked.slice(range.start, range.end), ["createError"])) {
      const open = range.start + call.open
      const stop = range.start + call.close
      const brace = open + 1 + masked.slice(open + 1, stop).search(/\S|$/)
      if (masked[brace] !== "{") continue
      const close = closing(masked, brace)
      if (close === -1 || close > stop || !/^\s*[,)]/.test(masked.slice(close + 1, stop + 1))) continue
      const keys = members(masked, brace, close).flatMap((member) => keyOf(file, member) ?? [])
      for (const [from, to] of renames) {
        const key = keys.find((item) => item.name === from)
        if (!key || keys.some((item) => item.name === to)) continue
        result.edits.push({
          start: key.start,
          end: key.end,
          text: key.shorthand ? `${to}: ${from}` : key.quote ? `${key.quote}${to}${key.quote}` : to,
        })
      }
    }
  }
  return result
}

interface Attribute {
  name: string
  start: number
  end: number
  value?: { kind: "string" | "expression" | "bare"; text: string; quote?: string }
}

/** The offset after the `}` that closes the `{` at `at`, skipping strings, or -1. */
function braces(source: string, at: number): number {
  let depth = 0
  for (let i = at; i < source.length; i++) {
    const c = source[i]!
    if (c === '"' || c === "'" || c === "`") {
      for (i++; i < source.length && source[i] !== c; i += source[i] === "\\" ? 2 : 1);
    } else if (c === "{") depth++
    else if (c === "}" && --depth === 0) return i + 1
  }
  return -1
}

const ATTRIBUTE_NAME = /[^\s=/>{"'<]+/y
const BARE_VALUE = /[^\s>]+/y

/** The attributes of the tag whose name ends at `at`, or `undefined` for a tag this reader cannot follow. */
export function attributesAt(source: string, at: number): Attribute[] | undefined {
  const found: Attribute[] = []
  let i = at
  const space = () => {
    while (i < source.length && /\s/.test(source[i]!)) i++
  }
  for (;;) {
    space()
    const c = source[i]
    if (c === undefined) return undefined
    if (c === ">" || (c === "/" && source[i + 1] === ">")) return found
    if (c === "{") {
      i = braces(source, i)
      if (i === -1) return undefined
      continue
    }
    ATTRIBUTE_NAME.lastIndex = i
    const name = ATTRIBUTE_NAME.exec(source)
    if (!name) return undefined
    const attribute: Attribute = { name: name[0], start: i, end: i + name[0].length }
    i = attribute.end
    space()
    if (source[i] === "=") {
      i++
      space()
      const open = source[i]
      if (open === '"' || open === "'") {
        const close = source.indexOf(open, i + 1)
        if (close === -1) return undefined
        attribute.value = { kind: "string", text: source.slice(i + 1, close), quote: open }
        i = close + 1
      } else if (open === "{") {
        const close = braces(source, i)
        if (close === -1) return undefined
        attribute.value = { kind: "expression", text: source.slice(i + 1, close - 1).trim() }
        i = close
      } else {
        BARE_VALUE.lastIndex = i
        const bare = BARE_VALUE.exec(source)
        if (!bare) return undefined
        attribute.value = { kind: "bare", text: bare[0] }
        i += bare[0].length
      }
      attribute.end = i
    }
    found.push(attribute)
  }
}

/** `statusCode` and `statusMessage` of a `createError({ … })` literal become `status` and `statusText`. */
export function createErrorKeys(file: SourceFile): FixResult {
  return errorKeys(file, [
    ["statusCode", "status"],
    ["statusMessage", "statusText"],
  ])
}

const ATTRIBUTE = {
  href: new Set(["href", ":href", "v-bind:href"]),
  to: new Set(["to", ":to", "v-bind:to"]),
  prefetch: new Set(["prefetch", ":prefetch", "v-bind:prefetch"]),
}

/** Whether the `<` of a tag at `at` is code: `mask` reads the `/` of a closing tag as a regular expression and blanks the rest of its line, so a tag after `</x>` on a line is blank in `masked` too. */
export function visible(file: SourceFile, at: number): boolean {
  const { source, masked } = file
  if (masked[at] === "<") return true
  return masked[at] === " " && source.slice(source.lastIndexOf("\n", at - 1) + 1, at).includes("</")
}

/** The edits that write `to` for `href` (the same prefix) on the tags `names` in `regions`, unless the tag has `to`; `noPrefetch` writes `:prefetch="false"` when `prefetch` is not given. */
function linkAttributes(
  file: SourceFile,
  regions: SourceFile["code"] | SourceFile["template"],
  names: string[],
  noPrefetch: boolean,
  passHref = false,
): FixResult {
  const result: FixResult = { edits: [], left: [] }
  if (!names.length) return result
  const { source } = file
  const tag = new RegExp(`(?<![\\w$.])<(?:${names.map(regExp).join("|")})(?=[\\s/>])`, "g")
  for (const region of regions) {
    for (const found of source.slice(region.start, region.end).matchAll(tag)) {
      if (!visible(file, region.start + found.index)) continue
      const attributes = attributesAt(source, region.start + found.index + found[0].length)
      if (!attributes) continue
      const has = (set: Set<string>) => attributes.some((attribute) => set.has(attribute.name))
      const legacy = attributes.some((attribute) => attribute.name === "legacyBehavior")
      for (const attribute of attributes) {
        if (passHref && attribute.name === "passHref" && !legacy) {
          const before = /[ \t]*(?:\r?\n[ \t]*)?$/.exec(
            source.slice(Math.max(0, attribute.start - 200), attribute.start),
          )![0].length
          result.edits.push({ start: attribute.start - before, end: attribute.end, text: "" })
          continue
        }
        if (ATTRIBUTE.href.has(attribute.name) && !has(ATTRIBUTE.to)) {
          const prefix = attribute.name.slice(0, attribute.name.length - "href".length)
          result.edits.push({
            start: attribute.start,
            end: attribute.start + attribute.name.length,
            text: `${prefix}to`,
          })
        } else if (
          noPrefetch &&
          /^(?:noPrefetch|no-prefetch)$/.test(attribute.name) &&
          !attribute.value &&
          !has(ATTRIBUTE.prefetch)
        )
          result.edits.push({ start: attribute.start, end: attribute.end, text: ':prefetch="false"' })
      }
    }
  }
  return result
}

/** `href` and a bare `noPrefetch` of a `<NuxtLink>` in a Vue template become `to` and `:prefetch="false"`. */
export function nuxtLinkProps(file: SourceFile): FixResult {
  return linkAttributes(file, file.template, ["NuxtLink", "nuxt-link"], true)
}

/** `href` of the `<Link>` that `next/link` is imported as becomes `to`, and its `passHref`, which a link that renders its own `<a>` has no use for, goes. */
export function nextLinkHref(file: SourceFile): FixResult {
  const names = new Set<string>()
  for (const statement of importsOf(file).flat())
    if (statement.specifier === "next/link")
      for (const binding of statement.bindings)
        if (binding.kind === "default" && !binding.typeOnly) names.add(binding.local)
  return linkAttributes(file, file.code, [...names], false, true)
}

/** `href` of the `<Link>` that `@qwik.dev/router` is imported as becomes `to`. */
export function qwikLinkHref(file: SourceFile): FixResult {
  const names = new Set<string>()
  for (const statement of importsOf(file).flat())
    if (statement.specifier === "@qwik.dev/router")
      for (const binding of statement.bindings)
        if (binding.kind === "named" && binding.imported === "Link" && !binding.typeOnly) names.add(binding.local)
  return linkAttributes(file, file.code, [...names], false)
}
