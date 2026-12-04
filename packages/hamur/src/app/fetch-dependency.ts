import type { FetchOptions } from "../shared/fetch.ts"

function dependencyQueryValue(item: unknown): string {
  if (item === null) return ""
  if (item instanceof Date) return item.toISOString()
  if (typeof item === "object") return JSON.stringify(item) ?? ""
  return String(item)
}

/** `url` with `query` applied as `$fetch` applies it, without the hash. */
function dependencyURL(url: string, query: Record<string, unknown> | undefined): string {
  const hash = url.indexOf("#")
  const path = hash === -1 ? url : url.slice(0, hash)
  if (!query) return path
  const mark = path.indexOf("?")
  const params = new URLSearchParams(mark === -1 ? "" : path.slice(mark + 1))
  for (const name of Object.keys(query)) {
    const value = query[name]
    if (value === undefined) continue
    params.delete(name)
    for (const item of Array.isArray(value) ? value : [value])
      if (item !== undefined) params.append(name, dependencyQueryValue(item))
  }
  const search = params.toString()
  return `${mark === -1 ? path : path.slice(0, mark)}${search ? `?${search}` : ""}`
}

/**
 * The dependency a loader's `ctx.fetch(input, options)` records: an app path as written, with the call's
 * `query` applied and no `baseURL`; any other target its absolute `href`.
 */
export function fetchDependency(input: string, options?: FetchOptions): string {
  const target = dependencyURL(input, options?.query)
  const base = options?.baseURL
  const absolute = /^[a-z][a-z\d+.-]*:/i.test(target)
  if (!absolute && base === undefined) return target
  const joined = absolute || !base ? target : `${base.replace(/\/+$/, "")}/${target.replace(/^\/+/, "")}`
  try {
    return new URL(joined).href
  } catch {
    return joined
  }
}
