import type { CmsMedia } from "../types.ts"
import { isMediaId, MEDIA_ROUTE, mediaIdOf } from "./media-url.ts"

type Json = Record<string, unknown>

/** What an entry shows of a file: `null` for one no visitor may read, `undefined` to leave the entry as it is stored. */
type Lookup = (id: string) => CmsMedia | null | undefined

export interface EntryMedia {
  /** `app.baseURL`. */
  baseURL: string
  /** The files of `ids`, by id, without those no visitor may read. */
  read(ids: readonly string[]): Promise<ReadonlyMap<string, CmsMedia>>
  /** The JSON Schema of the props of the component `tag`, which marks those that hold a file. */
  schemaOf?(tag: string): unknown
}

/** A value nested deeper than this is left as it is stored. */
const DEPTH_MAX = 500

const isRecord = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value)

/** `value` with `change` applied to each item or field; the same value when nothing changed. */
function mapped(value: unknown[] | Json, change: (item: unknown, key: string) => unknown): unknown {
  let changed = false
  const entries = Object.entries(value).map(([key, item]): [string, unknown] => {
    const next = change(item, key)
    changed ||= next !== item
    return [key, next]
  })
  if (!changed) return value
  return Array.isArray(value) ? entries.map(([, item]) => item) : Object.fromEntries(entries)
}

const BRANCHES = ["allOf", "anyOf", "oneOf"] as const

/** The schema a local `$ref` of `root` names. */
const referred = (root: unknown, ref: string): unknown =>
  ref
    .slice(1)
    .split("/")
    .slice(1)
    .map((part) => decodeURIComponent(part).replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce<unknown>((at, part) => (isRecord(at) ? at[part] : undefined), root)

/** `props` with each string its schema marks `"media"`, in `properties` and `items` at any depth, changed by `change`. */
function markedProps(root: unknown, props: Json, change: (text: string) => string): Json {
  const visit = (schema: unknown, value: unknown, seen: Set<unknown>): unknown => {
    if (!isRecord(schema) || seen.has(schema)) return value
    seen.add(schema)
    if (schema["x-hamur-cms"] === "media" && typeof value === "string") return change(value)
    let result = value
    for (const key of BRANCHES)
      if (Array.isArray(schema[key])) for (const branch of schema[key]) result = visit(branch, result, seen)
    if (typeof schema.$ref === "string" && schema.$ref.startsWith("#"))
      result = visit(referred(root, schema.$ref), result, seen)
    const { properties, items } = schema
    if (isRecord(properties) && isRecord(result))
      return mapped(result, (item, key) =>
        Object.hasOwn(properties, key) ? visit(properties[key], item, new Set()) : item,
      )
    return isRecord(items) && Array.isArray(result) ? mapped(result, (item) => visit(items, item, new Set())) : result
  }
  return visit(root, props, new Set()) as Json
}

/** The change of one entry by what `look` says of each file its documents name. */
function showing(look: Lookup, { baseURL, schemaOf }: Pick<EntryMedia, "baseURL" | "schemaOf">) {
  const prop = (text: string): string => {
    const id = isMediaId(text) ? text : mediaIdOf(text, baseURL)
    const file = id === undefined ? undefined : look(id)
    return file === undefined ? text : (file?.url ?? `${MEDIA_ROUTE}${id}`)
  }
  const image = (node: unknown[], props: Json): unknown[] => {
    const id = mediaIdOf(props.src, baseURL)
    const file = id === undefined ? undefined : look(id)
    if (file === undefined) return node
    if (file === null) return ["html", {}]
    const { url, width, height, alt } = file
    const size = width === undefined || height === undefined ? {} : { width, height }
    const shown = { ...props, src: url, alt: props.alt || alt, ...size, loading: "lazy", decoding: "async" }
    return ["img", shown, ...node.slice(2)]
  }
  return function visit(value: unknown, depth = 0): unknown {
    if (typeof value !== "object" || value === null || depth > DEPTH_MAX) return value
    if (!Array.isArray(value)) return mapped(value as Json, (item) => visit(item, depth + 1))
    const [tag, props] = value as unknown[]
    if (typeof tag !== "string" || !isRecord(props)) return mapped(value, (item) => visit(item, depth + 1))
    if (tag === "img") return image(value, props)
    const schema = schemaOf?.(tag)
    const filled = schema === undefined ? props : markedProps(schema, props, prop)
    const node = filled === props ? value : [tag, filled, ...value.slice(2)]
    return mapped(node, (item) => visit(item, depth + 1))
  }
}

/**
 * `entries` as a visitor reads them: an image of the text that names a file of the library has its URL, size and, without an `alt` of its
 * own, its alternative text, and a block's prop that holds a file has its URL. A picture no visitor may read becomes a node that renders
 * nothing. All files are read in one call, none when no entry names one; an entry nothing changes in is the same object.
 */
export async function withMedia<T extends object>(entries: readonly T[], media: EntryMedia): Promise<T[]> {
  const ids = new Set<string>()
  const collect = showing((id) => void ids.add(id), media)
  for (const entry of entries) collect(entry)
  if (!ids.size) return [...entries]
  const files = await media.read([...ids])
  const show = showing((id) => files.get(id) ?? null, media)
  return entries.map((entry) => show(entry) as T)
}
