import { MAX_INPUT_DEPTH } from "../shared/payload-types.ts"
import { createError } from "./error.ts"

const MAX_INDEX = 1000

/** The query key of a handler's form post, `<id>` or `<id>:<instance>`; never part of a route. */
export const FORM_KEY = "_fn"

export function withoutFormKey(url: URL): URL {
  if (!url.searchParams.has(FORM_KEY)) return url
  const clean = new URL(url)
  clean.searchParams.delete(FORM_KEY)
  return clean
}

type Container = Record<string, unknown> | unknown[]
type Key = string | number

/** `a.b[0].c` → `["a", "b", 0, "c"]`; a name that does not parse as a path is one key. */
export function pathOf(name: string): Key[] {
  const keys: Key[] = []
  let i = 0
  let key = ""
  const flush = () => {
    if (key) keys.push(key)
    key = ""
  }
  while (i < name.length) {
    const char = name[i]!
    if (char === ".") {
      if (!key && name[i - 1] !== "]") return [name]
      flush()
      i++
    } else if (char === "[") {
      const end = name.indexOf("]", i)
      if (end < 0 || (!key && !keys.length)) return [name]
      flush()
      const inner = name.slice(i + 1, end)
      if (/^\d+$/.test(inner)) keys.push(indexOf(inner, name))
      else if (inner) keys.push(inner)
      else return [name]
      i = end + 1
    } else {
      key += char
      i++
    }
  }
  flush()
  return keys.length ? keys : [name]
}

function indexOf(text: string, name: string): number {
  const index = Number(text)
  if (index >= MAX_INDEX)
    throw createError({ status: 400, message: `Form field index too large in ${JSON.stringify(name)}` })
  return index
}

/** A key written after a dot is a string; on a list, one of digits is an index, with the limit of `a[n]`. */
function keyOn(target: Container, key: Key, name: string): Key {
  return Array.isArray(target) && typeof key === "string" && /^\d+$/.test(key) ? indexOf(key, name) : key
}

function set(target: Container, key: Key, value: unknown, name: string): void {
  if (Array.isArray(target) && typeof key === "number") target[key] = value
  else if (Array.isArray(target) && key === "length")
    throw createError({ status: 400, message: `Form field ${JSON.stringify(name)} sets the length of a list` })
  else Object.defineProperty(target, String(key), { value, enumerable: true, writable: true, configurable: true })
}

function get(target: Container, key: Key): unknown {
  if (Array.isArray(target) && typeof key === "number") return target[key]
  return Object.hasOwn(target, String(key)) ? (target as Record<string, unknown>)[String(key)] : undefined
}

function decoded(prefix: string | undefined, value: FormDataEntryValue): unknown {
  if (typeof value !== "string") return value
  if (value === "") return undefined
  if (prefix === "n") return Number(value)
  if (prefix === "b") return value === "on" || value === "true"
  return value
}

/** The field name without its `n:` or `b:` prefix, and the prefix. */
export function fieldName(name: string): { name: string; prefix?: "n" | "b" } {
  if (name.startsWith("n:")) return { name: name.slice(2), prefix: "n" }
  if (name.startsWith("b:")) return { name: name.slice(2), prefix: "b" }
  return { name }
}

/** Form entries as a nested object in one pass; `_`-prefixed names and files are kept unless `keep` drops them. */
export function decodeEntries(
  entries: Iterable<[string, FormDataEntryValue]>,
  keep: (name: string, value: FormDataEntryValue) => boolean = () => true,
): Record<string, unknown> {
  const root: Record<string, unknown> = {}
  const repeated = new Set<string>()
  const seen = new Set<string>()
  for (const [raw, entry] of entries) {
    const { name, prefix } = fieldName(raw)
    if (!keep(name, entry)) continue
    const value = decoded(prefix, entry)
    const path = pathOf(name)
    if (path.length > MAX_INPUT_DEPTH - 2)
      throw createError({
        status: 400,
        message: `Form field ${JSON.stringify(name)} nests deeper than ${MAX_INPUT_DEPTH}`,
      })
    let target: Container = root
    for (let index = 0; index < path.length - 1; index++) {
      const key = keyOn(target, path[index]!, name)
      let next = get(target, key)
      if (typeof next !== "object" || next === null || next instanceof File) {
        next = typeof path[index + 1] === "number" ? [] : {}
        set(target, key, next, name)
      }
      target = next as Container
    }
    const leaf = keyOn(target, path[path.length - 1]!, name)
    if (!seen.has(name)) {
      seen.add(name)
      set(target, leaf, value, name)
    } else if (repeated.has(name)) {
      const list = get(target, leaf)
      if (Array.isArray(list)) list.push(value)
      else set(target, leaf, list === undefined ? [value] : [list, value], name)
    } else {
      repeated.add(name)
      set(target, leaf, [get(target, leaf), value], name)
    }
  }
  return root
}

/** `a.b` and `a[0]` nest, a repeated name gives an array, `n:` and `b:` coerce, `""` is `undefined`, files stay files. */
export function formToObject(form: FormData): Record<string, unknown> {
  return decodeEntries(form)
}
