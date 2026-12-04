const TAG = /^[\x21-\x2b\x2d-\x7e]{1,256}$/
const RESERVED = ["path:", "route:", "layout:"] as const

const reaches = (prefix: (typeof RESERVED)[number], rest: string) =>
  prefix === "path:"
    ? `revalidatePath(${JSON.stringify(rest)})`
    : prefix === "layout:"
      ? `revalidatePath(${JSON.stringify(rest)}, "layout")`
      : `revalidatePath(<page pattern>, "page")`

/** Why `tag` is not a cache tag, `undefined` when it is; `reserved` allows Hamur's own prefixes, as `revalidateTag` does. */
export function cacheTagProblem(tag: unknown, reserved: boolean): string | undefined {
  if (typeof tag !== "string" || !TAG.test(tag)) {
    return `cache tag ${typeof tag === "string" ? JSON.stringify(tag) : String(tag)} must be 1 to 256 printable ASCII characters without spaces or commas`
  }
  if (reserved) return undefined
  const prefix = RESERVED.find((name) => tag.startsWith(name))
  return (
    prefix &&
    `cache tag ${JSON.stringify(tag)} uses the reserved prefix "${prefix}"; ${reaches(prefix, tag.slice(prefix.length))} reaches it`
  )
}

export function checkCacheTag(tag: unknown, reserved: boolean): string {
  const problem = cacheTagProblem(tag, reserved)
  if (problem) throw new TypeError(problem)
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

/** How many tags each host's tag header takes; a host not listed takes any number. */
const HEADER_LIMITS: Record<string, number> = { vercel: 128, netlify: 500 }

const layoutDepth = (tag: string) => tag.slice("layout:".length).split("/").filter(Boolean).length

/**
 * An answer's tags as its CDN tag header carries them: explicit first, then `path:`, `route:` and the `layout:` tags from
 * the deepest, comma-separated and cut from the end to `host`'s limit. `cut` counts the tags left out, `limit` names the limit.
 */
export function cdnTagValue(tags: Iterable<string>, host: string): { value: string; cut: number; limit?: string } {
  const all = [...new Set(tags)]
  const prefixed = (prefix: string) => all.filter((tag) => tag.startsWith(prefix))
  const ordered = [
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
