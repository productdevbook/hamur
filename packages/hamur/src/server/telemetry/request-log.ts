import { REDACTED, type Redactor } from "../../log/index.ts"
import { createRouteRules } from "../../shared/route-rules.ts"
import { stripBase } from "../../shared/url.ts"
import { eventLog, type HamurEvent } from "../event.ts"

/** `server.requestLog` resolved. */
export interface RequestLogOptions {
  query: boolean
  assets: boolean
  skip: string[]
}

export type RequestLogSetting = boolean | Partial<RequestLogOptions> | undefined

/** `HAMUR_REQUEST_LOG`: `1`/`true` on, `0`/`false` off; anything else keeps the config. */
export function resolveRequestLog(setting: RequestLogSetting, env: string | undefined): RequestLogOptions | false {
  const value = env?.trim().toLowerCase()
  const on = value === "1" || value === "true" ? true : value === "0" || value === "false" ? false : !!setting
  if (!on) return false
  const config = typeof setting === "object" ? setting : {}
  return { query: config.query ?? false, assets: config.assets ?? false, skip: [...(config.skip ?? [])] }
}

export interface RequestLog {
  /** False when the request is not logged: a skipped path, or a public file without `assets: true`. */
  wants(pathname: string, asset: boolean): boolean
  /** `label`: the function label of a server function call, written in place of the path. */
  write(event: HamurEvent, response: Response, start: number, route: string | undefined, label?: string): void
}

function redactedQuery(search: string, redactor: Redactor): string {
  if (search.length < 2) return ""
  const parts = search
    .slice(1)
    .split("&")
    .map((part) => {
      const at = part.indexOf("=")
      const name = at === -1 ? part : part.slice(0, at)
      let key = name
      try {
        key = decodeURIComponent(name.replace(/\+/g, " "))
      } catch {}
      return at !== -1 && redactor.test(key) ? `${name}=${REDACTED}` : part
    })
  return `?${parts.join("&")}`
}

/** One record per request, written when `fetch` returns the `Response`. */
export function createRequestLog(
  options: RequestLogOptions,
  redactor: Redactor,
  baseURL: string,
  caseSensitive: boolean,
): RequestLog {
  const skip = options.skip.length
    ? createRouteRules(Object.fromEntries(options.skip.map((pattern) => [pattern, {}])), caseSensitive)
    : undefined
  return {
    wants(pathname, asset) {
      if (asset && !options.assets) return false
      if (!skip) return true
      const path = stripBase(pathname, baseURL)
      return path === undefined || skip.match(path).matches.length === 0
    },
    write(event, response, start, route, label) {
      const { status } = response
      const duration = Math.round((performance.now() - start) * 10) / 10
      const path =
        label ??
        (options.query ? `${event.url.pathname}${redactedQuery(event.url.search, redactor)}` : event.url.pathname)
      const fields: Record<string, unknown> = { method: event.method, path, status, duration }
      if (route !== undefined) fields.route = route
      const log = eventLog(event).child({ name: "hamur" })
      const msg = `${label === undefined ? event.method : "function"} ${path} ${status} ${duration}ms`
      if (status >= 500) log.error(msg, fields)
      else if (status >= 400) log.warn(msg, fields)
      else log.info(msg, fields)
    },
  }
}
