import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2407, HAMUR_E2458 } from "../shared/diagnostics/texts/server.ts"
const TAG = /^[\x21-\x2b\x2d-\x7e]{1,256}$/
const TENANT = "hamur:tenant:"
const RESERVED = ["path:", "route:", "layout:", TENANT] as const

const reaches = (prefix: (typeof RESERVED)[number], rest: string) =>
  prefix === "path:"
    ? `revalidatePath(${JSON.stringify(rest)})`
    : prefix === "layout:"
      ? `revalidatePath(${JSON.stringify(rest)}, "layout")`
      : prefix === TENANT
        ? `revalidateTag(${JSON.stringify(prefix + rest)})`
        : `revalidatePath(<page pattern>, "page")`

/** Why `tag` is not a cache tag, `undefined` when it is; `reserved` allows Hamur's own prefixes, as `revalidateTag` does. */
function tagError(tag: unknown, reserved: boolean): DiagnosticError | undefined {
  if (typeof tag !== "string" || !TAG.test(tag))
    return new DiagnosticError(HAMUR_E2407, {
      tag: typeof tag === "string" ? JSON.stringify(tag) : String(tag),
    })
  if (reserved) return undefined
  const prefix = RESERVED.find((name) => tag.startsWith(name))
  return (
    prefix &&
    new DiagnosticError(HAMUR_E2458, {
      tag: JSON.stringify(tag),
      prefix: `"${prefix}"`,
      reaches: reaches(prefix, tag.slice(prefix.length)),
    })
  )
}

/** The text of why `tag` is not a cache tag, `undefined` when it is. */
export function cacheTagProblem(tag: unknown, reserved: boolean): string | undefined {
  return tagError(tag, reserved)?.text
}

export function checkCacheTag(tag: unknown, reserved: boolean): string {
  const problem = tagError(tag, reserved)
  if (problem) throw problem
  return tag as string
}

const trimmed = (path: string) => (path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path)

/** `,` is sent as `%2C`; a tag past 256 characters is left out. */
const written = (tag: string): string | undefined => {
  const encoded = tag.replaceAll(",", "%2C")
  return TAG.test(encoded) ? encoded : undefined
}

export const pathTag = (path: string) => written(`path:${trimmed(path)}`)
export const routeTag = (name: string) => written(`route:${name}`)
export const layoutTag = (prefix: string) => written(`layout:${trimmed(prefix)}`)

/** The implicit tags of an app path (below `app.baseURL`, no query), the trailing `/` of a non-root path dropped; `,` is sent as `%2C` and a tag past 256 characters is left out. */
export function implicitTags(path: string, extra: { route?: string; layouts?: boolean } = {}): string[] {
  const tags = [pathTag(path)]
  if (extra.route !== undefined) tags.push(routeTag(extra.route))
  if (extra.layouts) {
    tags.push(layoutTag("/"))
    let prefix = ""
    for (const segment of trimmed(path).split("/").filter(Boolean)) tags.push(layoutTag((prefix += `/${segment}`)))
  }
  return tags.filter((tag): tag is string => tag !== undefined)
}

/** The tag an answer to a request of `tenant` has at a CDN, and no cache entry of the server. */
export const tenantCdnTag = (tenant: string) => `${TENANT}${tenant}`

/** How many tags each host's tag header takes; a host not listed takes any number. */
const HEADER_LIMITS: Record<string, number> = { vercel: 128, netlify: 500 }

const layoutDepth = (tag: string) => tag.slice("layout:".length).split("/").filter(Boolean).length

/**
 * An answer's tags as its CDN tag header carries them: its tenant's and the explicit ones first, then `path:`, `route:` and the `layout:` tags from
 * the deepest, comma-separated and cut from the end to `host`'s limit. `cut` counts the tags left out, `limit` names the limit.
 */
export function cdnTagValue(tags: Iterable<string>, host: string): { value: string; cut: number; limit?: string } {
  const all = [...new Set(tags)]
  const prefixed = (prefix: string) => all.filter((tag) => tag.startsWith(prefix))
  const ordered = [
    ...prefixed(TENANT),
    ...all.filter((tag) => !RESERVED.some((prefix) => tag.startsWith(prefix))),
    ...prefixed("path:"),
    ...prefixed("route:"),
    ...prefixed("layout:").sort((a, b) => layoutDepth(b) - layoutDepth(a)),
  ]
  const limit = Object.hasOwn(HEADER_LIMITS, host) ? HEADER_LIMITS[host]! : Infinity
  const kept = Math.min(ordered.length, limit)
  const value = ordered.slice(0, kept).join(",")
  if (kept === ordered.length) return { value, cut: 0 }
  return { value, cut: ordered.length - kept, limit: String(limit) }
}
