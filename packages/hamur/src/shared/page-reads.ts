/** One read of a page or a layout as the build read it, plain data so a route manifest file carries it. */
export interface ReadRecord {
  /** The id of its handler; absent for a function of `app/`. */
  h?: string
  /** Its input, each value of the URL as `{ "~p": name }` (a param) or `{ "~s": name }` (a query key). */
  i?: unknown
  lazy?: true
  /** What runs it is in the module that declares it: a function of `app/`, or a handler whose stub has middleware. */
  code?: true
  /** The handler has `prerender`. */
  prerender?: true
}

/** Whether the browser has `reads` to run after a navigation and with `ssr: false`. */
export const runsInBrowser = (reads: Readonly<Record<string, ReadRecord>> | undefined): boolean =>
  Object.keys(reads ?? {}).length > 0

/** The params and the search a page or a slot page sees, after its schemas. */
export interface ReadPlace {
  params: Readonly<Record<string, unknown>>
  search: Readonly<Record<string, unknown>>
}

type Source = { kind: "~p" | "~s"; name: string }

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function sourceIn(value: unknown): Source | undefined {
  if (!isRecord(value)) return undefined
  const [kind, ...rest] = Object.keys(value)
  if (rest.length || (kind !== "~p" && kind !== "~s")) return undefined
  const name = value[kind]
  return typeof name === "string" ? { kind, name } : undefined
}

/** The key in `params` of a param spelled as its file name writes it. */
const paramKey = (name: string) => name.replace(/^\.\.\./, "").replace(/\?$/, "")

const fromPlace = ({ kind, name }: Source, { params, search }: ReadPlace): unknown => {
  if (kind === "~s") return Object.hasOwn(search, name) ? search[name] : undefined
  const key = paramKey(name)
  if (Object.hasOwn(params, key)) return params[key]
  return name.startsWith("...") && name.endsWith("?") ? [] : undefined
}

type InputBinding = (place: ReadPlace, borrowed?: () => void) => unknown

/** Bind a build record once. Only values taken from a schema or the route can alias mutable user data. */
export function bindReadInput(input: unknown): InputBinding {
  const source = sourceIn(input)
  if (source)
    return (place, borrowed) => {
      const value = fromPlace(source, place)
      if (value !== null && typeof value === "object") borrowed?.()
      return value
    }
  if (Array.isArray(input)) {
    const items = input.map(bindReadInput)
    return (place, borrowed) => items.map((item) => item(place, borrowed))
  }
  if (!isRecord(input)) return () => input
  const fields = Object.keys(input).map((key) => ({ key, bind: bindReadInput(input[key]) }))
  return (place, borrowed) => {
    const out: Record<string, unknown> = {}
    for (const { key, bind } of fields) {
      const value = bind(place, borrowed)
      if (value === undefined) continue
      if (key === "__proto__")
        Object.defineProperty(out, key, { value, enumerable: true, writable: true, configurable: true })
      else out[key] = value
    }
    return out
  }
}

/** The input of a read at `place`; a key whose value the URL does not have is left out. */
export function readInput(input: unknown, place: ReadPlace): unknown {
  return bindReadInput(input)(place)
}

/** The first `param()` of `input` that must have a value and has none in `params`. */
export function missingParam(input: unknown, params: ReadPlace["params"]): string | undefined {
  const source = sourceIn(input)
  if (source)
    return source.kind === "~p" && !source.name.endsWith("?") && !Object.hasOwn(params, paramKey(source.name))
      ? source.name
      : undefined
  if (typeof input !== "object" || input === null) return undefined
  for (const item of Object.values(input)) {
    const missing = missingParam(item, params)
    if (missing !== undefined) return missing
  }
  return undefined
}

/** Whether `input` takes a param (`~p`) or a query key (`~s`) of the URL. */
export function hasSource(input: unknown, kind: "~p" | "~s"): boolean {
  const source = sourceIn(input)
  if (source) return source.kind === kind
  return typeof input === "object" && input !== null && Object.values(input).some((item) => hasSource(item, kind))
}

/** The query keys the `searchParam()` calls of `reads` name, each once. */
export function searchNames(reads: Readonly<Record<string, ReadRecord>> | undefined): string[] {
  const names = new Set<string>()
  const collect = (input: unknown): void => {
    const source = sourceIn(input)
    if (source?.kind === "~s") names.add(source.name)
    else if (!source && typeof input === "object" && input !== null) Object.values(input).forEach(collect)
  }
  for (const { i } of Object.values(reads ?? {})) collect(i)
  return [...names]
}

/** What of a page file decides the input or the moment of a read: it exports `search`, or sets `meta.params`, `meta.validate` or `meta.middleware`. */
export type ReadWait = "search" | "params" | "validate" | "middleware"

/** The literal values of a page's `meta` and folder configs a read needs before the page's module is loaded; an absent `staleTime` or `gcTime` is not known. */
export interface KnownMeta {
  /** `null` for a layout only the page's module tells; absent when none is set. */
  layout?: string | false | null
  staleTime?: number
  gcTime?: number
  /** It has route middleware, which sees the whole query, also when the reads do not wait for it. */
  middleware?: true
}
