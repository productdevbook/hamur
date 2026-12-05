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

/** Records what a `load` run reads from its URL parts; nothing while `quiet()` holds (inside `ctx.untrack`) or after `stop()`. */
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

  function record<T extends object>(target: T, one: (name: string) => void, every: () => void): T {
    return new Proxy(target, {
      get(object, prop, receiver) {
        if (typeof prop === "string") one(prop)
        return Reflect.get(object, prop, receiver)
      },
      has(object, prop) {
        if (typeof prop === "string") one(prop)
        return Reflect.has(object, prop)
      },
      getOwnPropertyDescriptor(object, prop) {
        if (typeof prop === "string") one(prop)
        return Reflect.getOwnPropertyDescriptor(object, prop)
      },
      ownKeys(object) {
        every()
        return Reflect.ownKeys(object)
      },
    })
  }

  const whole = <T extends object>(target: T): T => record(target, everyKey, everyKey)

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
  const paramsView = <T>(value: T) => viewOf("params", value, (target) => record(target, param, everyParam))
  const queryView = <T>(value: T) => viewOf("query", value, (target) => record(target, key, everyKey))
  const searchView = <T>(value: T, query: unknown) =>
    (value as unknown) === query ? queryView(value) : viewOf("search", value, whole)

  function route(target: ResolvedRoute): ResolvedRoute {
    return new Proxy(target, {
      get(object, prop, receiver) {
        if (prop === "params") return paramsView(object.params)
        if (prop === "query") return queryView(object.query)
        if (prop === "search") return searchView(object.search, object.query)
        if (prop === "path") everyParam()
        else if (prop === "fullPath" || prop === "mask") everything()
        return Reflect.get(object, prop, receiver)
      },
    })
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
    stop: () => void (stopped = true),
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
