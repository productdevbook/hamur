import type { ResolvedRoute } from "../adapter/types.ts"

/** The params and search keys one `load` run read; `true`: every param, every key. */
export interface UrlReads {
  params: string[] | true
  search: string[] | true
}

/** The URL parts of a `load`'s context. */
export interface UrlParts {
  params: Record<string, string | string[]>
  query: Record<string, string | string[]>
  search: Record<string, unknown>
  url: URL
  route: ResolvedRoute
}

export interface UrlReadsTracker {
  /** `parts` as views that record each read while the run is tracked. */
  view<T extends UrlParts>(parts: T): T
  /** Ends the recording: the run's promise settled. */
  stop(): void
  reads(): UrlReads
}

/**
 * Records what a `load` run reads from its URL parts; nothing while `quiet()` holds (inside `ctx.untrack`) or after `stop()`.
 * `params`, `query`, `search` and `route` are plain objects whose own properties record the read, so `structuredClone`,
 * `postMessage` and a fetch body take them as before, and a listing that reads the values records each key; asking only
 * for names (`in`, `Object.keys`) records nothing, which is why a route is kept only while the names of its params and
 * query keys are the same too. Once the run settled, the views hold their values as plain data.
 */
export function trackUrlReads(quiet: () => boolean = () => false): UrlReadsTracker {
  const params = new Set<string>()
  const keys = new Set<string>()
  let allParams = false
  let allKeys = false
  let stopped = false
  const on = () => !stopped && !quiet()
  const param = (name: string) => void (on() && params.add(name))
  const key = (name: string) => void (on() && keys.add(name))
  const everyParam = () => void (on() && (allParams = true))
  const everyKey = () => void (on() && (allKeys = true))
  const everything = () => (everyParam(), everyKey())

  const settled: Array<() => void> = []

  function accessors<T extends object>(target: T, get: (name: string) => () => unknown): T {
    const view = {} as T
    const own = (name: string, value: unknown) =>
      void Object.defineProperty(view, name, { value, enumerable: true, configurable: true, writable: true })
    for (const name of Object.keys(target))
      Object.defineProperty(view, name, {
        enumerable: true,
        configurable: true,
        get: get(name),
        set(value: unknown) {
          own(name, value)
        },
      })
    settled.push(() => {
      for (const name of Object.keys(view))
        if (Object.getOwnPropertyDescriptor(view, name)?.get) own(name, (target as Record<string, unknown>)[name])
    })
    return view
  }

  function record<T extends object>(target: T, read: (name: string) => void): T {
    return accessors(target, (name) => () => (read(name), (target as Record<string, unknown>)[name]))
  }

  const whole = <T extends object>(target: T): T => record(target, everyKey)

  function searchParams(target: URLSearchParams): URLSearchParams {
    return new Proxy(target, {
      get(object, prop) {
        if (prop === "get" || prop === "getAll" || prop === "has")
          return (name: string, ...rest: unknown[]) => {
            key(String(name))
            return Reflect.apply(object[prop], object, [name, ...rest])
          }
        everyKey()
        const value = Reflect.get(object, prop)
        return typeof value === "function" ? value.bind(object) : value
      },
    })
  }

  function url(target: URL): URL {
    let params: URLSearchParams | undefined
    return new Proxy(target, {
      get(object, prop) {
        if (prop === "searchParams") return (params ??= searchParams(object.searchParams))
        if (prop === "pathname") everyParam()
        else if (prop === "href" || prop === "search" || prop === "toString" || prop === "toJSON") everything()
        const value = Reflect.get(object, prop)
        return typeof value === "function" ? value.bind(object) : value
      },
      set: (object, prop, value) => Reflect.set(object, prop, value),
    })
  }

  const views = { params: new WeakMap(), query: new WeakMap(), search: new WeakMap() }
  const viewOf = <T>(kind: keyof typeof views, value: T, make: (value: T & object) => T): T =>
    watch(value, (target) => {
      let view = views[kind].get(target) as T | undefined
      if (!view) views[kind].set(target, (view = make(target)))
      return view
    })
  const paramsView = <T>(value: T) => viewOf("params", value, (target) => record(target, param))
  const queryView = <T>(value: T) => viewOf("query", value, (target) => record(target, key))
  const searchView = <T>(value: T, query: unknown) =>
    (value as unknown) === query ? queryView(value) : viewOf("search", value, whole)

  function route(target: ResolvedRoute): ResolvedRoute {
    const parts: Record<string, () => unknown> = {
      params: () => paramsView(target.params),
      query: () => queryView(target.query),
      search: () => searchView(target.search, target.query),
      path: () => (everyParam(), target.path),
      fullPath: () => (everything(), target.fullPath),
      mask: () => (everything(), target.mask),
    }
    return accessors(target, (name) => parts[name] ?? (() => (target as unknown as Record<string, unknown>)[name]))
  }

  return {
    view: (parts) => ({
      ...parts,
      params: paramsView(parts.params),
      query: queryView(parts.query),
      search: searchView(parts.search, parts.query),
      url: watch(parts.url, url),
      route: watch(parts.route, route),
    }),
    stop() {
      stopped = true
      for (const settle of settled.splice(0)) settle()
    },
    reads: () => ({
      params: allParams || [...params].sort(),
      search: allKeys || [...keys].sort(),
    }),
  }
}

const watch = <T>(value: T, view: (value: T & object) => T): T =>
  value !== null && typeof value === "object" ? view(value as T & object) : value

const names = (value: unknown): string[] | true | undefined =>
  value === true
    ? true
    : Array.isArray(value) && value.every((item) => typeof item === "string")
      ? (value as string[])
      : undefined

/** The well-formed records of a payload's `urlReads`. */
export function urlReadsOf(value: unknown): Record<string, UrlReads> {
  const reads: Record<string, UrlReads> = {}
  if (!value || typeof value !== "object" || Array.isArray(value)) return reads
  for (const [name, entry] of Object.entries(value)) {
    if (!entry || typeof entry !== "object") continue
    const params = names((entry as UrlReads).params)
    const search = names((entry as UrlReads).search)
    if (params !== undefined && search !== undefined) reads[name] = { params, search }
  }
  return reads
}
