import type { Manifest } from "../build/context.ts"
import { CSP_BASE_POLICY } from "../config/defaults.ts"
import type { ResolvedCsp } from "../config/types.ts"
import { MANIFEST_FILE } from "../shared/manifest.ts"
import { basePathOf, cdnURLOf, publicPathOf, sourcesAllow } from "../shared/public-url.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E2119 } from "../shared/diagnostics/server/HAMUR_E2119.ts"
import { HAMUR_E2120 } from "../shared/diagnostics/server/HAMUR_E2120.ts"
import { HAMUR_E2121 } from "../shared/diagnostics/server/HAMUR_E2121.ts"
import { siteOrigin } from "../shared/site.ts"

/** `app.baseURL` at server start, `HAMUR_APP_BASE_URL` when `experimental.runtimeBaseURL` lets it replace the build's. */
export function startBaseURL(built: string, env: Record<string, string | undefined>, runtimeBaseURL: boolean): string {
  const value = runtimeBaseURL ? env.HAMUR_APP_BASE_URL : undefined
  if (value === undefined || value === "") return built
  const base = basePathOf(value)
  if (base === undefined)
    throw new DiagnosticError(HAMUR_E2119, { name: "HAMUR_APP_BASE_URL", value: JSON.stringify(value) })
  return base
}

/** The public origin at server start, `HAMUR_ORIGIN` when it is set, else `app.origin`; `undefined` when neither is. */
export function startOrigin(
  configured: string | undefined,
  env: Record<string, string | undefined>,
): string | undefined {
  const value = env.HAMUR_ORIGIN
  if (value === undefined || value === "") return siteOrigin(configured)
  const origin = siteOrigin(value)
  if (origin === undefined)
    throw new DiagnosticError(HAMUR_E2120, { name: "HAMUR_ORIGIN", value: JSON.stringify(value) })
  return origin
}

/**
 * The prefix the server writes for the build's files at start: `HAMUR_APP_CDN_URL` when it is set (empty means no CDN), else the build's CDN URL,
 * else `baseURL`; `undefined` when it is the one the manifest was built with.
 */
export function startPublicPath(
  manifest: Pick<Manifest, "publicPath">,
  env: Record<string, string | undefined>,
  baseURL: string,
  buildAssetsDir: string,
): string | undefined {
  const built = manifest.publicPath
  if (built === undefined) return undefined
  const value = env.HAMUR_APP_CDN_URL
  let prefix: string
  if (value === undefined) prefix = /^https?:/.test(built) ? built : publicPathOf(baseURL, buildAssetsDir)
  else if (value === "") prefix = publicPathOf(baseURL, buildAssetsDir)
  else {
    const cdn = cdnURLOf(value)
    if (cdn === undefined)
      throw new DiagnosticError(HAMUR_E2121, { name: "HAMUR_APP_CDN_URL", value: JSON.stringify(value) })
    prefix = publicPathOf(cdn, buildAssetsDir)
  }
  return prefix === built ? undefined : prefix
}

const moved = (value: string, from: string, to: string) =>
  value.startsWith(from) ? `${to}${value.slice(from.length)}` : value

function relocate(value: unknown, from: string, to: string): unknown {
  if (typeof value === "string") return moved(value, from, to)
  if (Array.isArray(value)) return value.map((item) => relocate(item, from, to))
  if (typeof value !== "object" || value === null) return value
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [moved(key, from, to), relocate(item, from, to)]),
  )
}

/** The manifest with every URL, and every key that is a URL (`integrity`, `inline`), moved from its `publicPath` to `to`; the route manifest holds no URL. */
export function relocateManifest(manifest: Manifest, to: string): Manifest {
  const { routeManifest, publicPath: from = "", ...urls } = manifest
  return {
    ...(relocate(urls, from, to) as Omit<Manifest, "publicPath" | "routeManifest">),
    publicPath: to,
    ...(routeManifest ? { routeManifest } : {}),
  }
}

/** `url` with `?dpl=<id>`, which Vercel answers from the deployment it names. */
export const pinned = (url: string, id: string): string =>
  `${url}${url.includes("?") ? "&" : "?"}dpl=${encodeURIComponent(id)}`

/** The manifest with every URL of the build's files pinned to deployment `id`: the entry, the chunk and CSS lists, the import map's URLs, and the keys of `integrity` and `inline`, whose values stay. A URL outside `publicPath` (an `app.importMap` entry of another host) stays. */
export function pinManifest(manifest: Manifest, id: string): Manifest {
  const { routeManifest, publicPath = "", importMap, inline, integrity, deploymentId, ...urls } = manifest
  const own = (url: string) => (publicPath && url.startsWith(publicPath) ? pinned(url, id) : url)
  const walk = (value: unknown): unknown => {
    if (typeof value === "string") return own(value)
    if (Array.isArray(value)) return value.map(walk)
    if (typeof value !== "object" || value === null) return value
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, walk(item)]))
  }
  const keyed = <T>(table: Record<string, T>) =>
    Object.fromEntries(Object.entries(table).map(([url, value]) => [own(url), value]))
  return {
    ...(walk(urls) as Omit<
      Manifest,
      "publicPath" | "routeManifest" | "importMap" | "inline" | "integrity" | "deploymentId"
    >),
    ...(manifest.publicPath === undefined ? {} : { publicPath }),
    ...(importMap
      ? { importMap: Object.fromEntries(Object.entries(importMap).map(([specifier, url]) => [specifier, own(url)])) }
      : {}),
    ...(inline ? { inline: keyed(inline) } : {}),
    ...(integrity ? { integrity: keyed(integrity) } : {}),
    ...(routeManifest ? { routeManifest } : {}),
    ...(deploymentId ? { deploymentId } : {}),
  }
}

const FILE_DIRECTIVES = ["default-src", "script-src", "style-src", "img-src"]
const ELEMENT_DIRECTIVES: Record<string, string> = { "script-src-elem": "script-src", "style-src-elem": "style-src" }

const asBase = (list: readonly string[] | undefined, name: string) => {
  const base = CSP_BASE_POLICY[name]
  return !!list && !!base && list.length === base.length && list.every((value, index) => value === base[index])
}

/**
 * The policy with the origin of each absolute public path in `default-src`, `script-src`, `style-src` and `img-src` where the app's
 * `directives` left them as the base policy has them, and `script-src-elem` and `style-src-elem`, which the base policy lacks, made from those.
 * Without a `connect-src`, one made from the app's own `default-src` and the origins it lacks, since the client reads the chunk graph
 * with `fetch`; an app's own `connect-src` stays as written.
 * The server passes the build's prefix and the one it moved the files to: asset URLs inside the chunks keep the build's.
 */
export function withFilesOrigin(csp: ResolvedCsp, publicPaths: ReadonlyArray<string | undefined>): ResolvedCsp {
  const origins = [
    ...new Set(publicPaths.flatMap((path) => (path && /^https?:/.test(path) ? [new URL(path).origin] : []))),
  ]
  if (!origins.length) return csp
  const directives = { ...csp.directives }
  const fallback = directives["default-src"]
  const unreached = fallback ? origins.filter((origin) => !sourcesAllow(fallback, origin)) : []
  if (!directives["connect-src"] && !asBase(fallback, "default-src") && unreached.length)
    directives["connect-src"] = [...fallback!.filter((source) => source !== "'none'"), ...unreached]
  for (const [name, parent] of Object.entries(ELEMENT_DIRECTIVES))
    if (!directives[name] && asBase(directives[parent], parent)) directives[name] = [...directives[parent]!, ...origins]
  for (const name of FILE_DIRECTIVES)
    if (asBase(directives[name], name)) directives[name] = [...directives[name]!, ...origins]
  return { ...csp, directives }
}

/** The policy's report endpoint moved from the build's base to the base the server started with. */
export function withReportBase(csp: ResolvedCsp, from: string, to: string): ResolvedCsp {
  if (!csp.report || from === to) return csp
  const moved = (url: string) => (url.startsWith(from) ? `${to}${url.slice(from.length)}` : url)
  const report = moved(csp.report)
  return {
    ...csp,
    report,
    directives: {
      ...csp.directives,
      ...(csp.directives["report-uri"] ? { "report-uri": csp.directives["report-uri"].map(moved) } : {}),
    },
  }
}

/** The head with the manifest link and the unhashed favicon link the build wrote under its base moved to the base the server started with. */
export function withHeadBase<H extends { link?: unknown }>(head: H, from: string, to: string): H {
  if (from === to || !Array.isArray(head.link)) return head
  const built = (file: string) => `${from.replace(/\/+$/, "")}/${file}`
  const own = new Set([built(MANIFEST_FILE), built("favicon.ico")])
  const link = head.link.map((entry: unknown) => {
    const href = (entry as { href?: unknown } | null)?.href
    return typeof href === "string" && own.has(href)
      ? { ...(entry as object), href: `${to.replace(/\/+$/, "")}${href.slice(from.replace(/\/+$/, "").length)}` }
      : entry
  })
  return { ...head, link }
}
