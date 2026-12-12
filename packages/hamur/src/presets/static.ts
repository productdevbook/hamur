import { readdir } from "node:fs/promises"
import { join, relative } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { doorTable, serverRootOrder } from "../build/functions.ts"
import { buildLogger } from "../log/index.ts"
import { prerenderedPaths } from "./access-rules.ts"
import { writeRuleFiles } from "./rule-files.ts"
import {
  createRouteRules,
  hasConstraint,
  isrSeconds,
  splitRuleKey,
  unconditionalRule,
  type RouteRule,
} from "../shared/route-rules.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const SERVER_ONLY_RULES = ["proxy", "cors", "swr", "cache"] as const
/** What `_headers` and `_redirects` carry, which a method key, a condition or a regex constraint keeps out of them. */
const FILE_RULES = ["headers", "noindex", "redirect", "rewrite"] as const

/** What a build for files only cannot serve, one line each. */
export async function droppedByStatic(hamur: HamurContext): Promise<string[]> {
  const { rootDir, server } = hamur.options
  const written = await prerenderedPaths(hamur)
  const lines: string[] = []
  for (const route of hamur.serverRoutes) {
    if ((route.method === undefined || route.method === "GET") && written.has(route.path)) continue
    lines.push(`server route ${route.path} (${relative(rootDir, route.file)})`)
  }
  for (const { door, root } of serverRootOrder(doorTable(hamur)))
    root.middleware.forEach((_, index) => lines.push(`server middleware ${door.shown} (middleware[${index}])`))
  if (server.graphql && !written.has(server.graphql.path)) lines.push(`server.graphql at ${server.graphql.path}`)
  if (server.openapi && !written.has(server.openapi.path)) lines.push(`server.openapi at ${server.openapi.path}`)
  if (server.openapi && server.openapi.ui) lines.push(`server.openapi.ui at ${server.openapi.ui.path}`)
  if (server.fallbackProxy !== undefined) lines.push("server.fallbackProxy")
  for (const [pattern, value] of Object.entries(hamur.routeRules ?? {})) {
    const { method, pattern: path } = splitRuleKey(pattern)
    const constrained = hasConstraint(path)
    const scoped = method !== undefined || constrained || unconditionalRule(value) === undefined
    const entries: RouteRule[] = Array.isArray(value) ? value : [value]
    const keys = (scoped ? [...FILE_RULES, ...SERVER_ONLY_RULES] : SERVER_ONLY_RULES).filter((key) =>
      entries.some((rule) => rule[key] !== undefined && rule[key] !== false),
    )
    if (keys.length)
      lines.push(
        `route rule ${JSON.stringify(pattern)} ${keys.join(", ")}${method !== undefined ? " (method key)" : constrained ? " (regex constraint)" : scoped ? " (condition)" : ""}`,
      )
  }
  return lines
}

/** The one warning for the prerendered paths under an `isr` rule, which a files-only output serves as they were built. */
async function isrOnStatic(hamur: HamurContext): Promise<string | undefined> {
  const rules = createRouteRules(hamur.routeRules)
  const paths = [...(await prerenderedPaths(hamur))]
    .filter((path) => isrSeconds(rules.match(path).rule) !== undefined)
    .toSorted()
  if (!paths.length) return undefined
  return `isr needs a server preset; ${paths.join(", ")} ${paths.length === 1 ? "is served as a static file" : "are served as static files"}`
}

export const DRAFT_ON_STATIC = "useDraftMode needs a server preset; the static preset supports preview mode only"
export const TENANTS_ON_STATIC = "site.tenants needs a server preset; the static preset serves every host with site.url"

/** Whether a source file below the server dir calls `useDraftMode`, which a files-only output never runs. */
async function draftOnStatic(hamur: HamurContext): Promise<boolean> {
  const { serverDir } = hamur.options
  const names = await readdir(serverDir, { recursive: true }).catch(() => [] as string[])
  for (const name of names.toSorted()) {
    if (!/\.[cm]?[jt]sx?$/.test(name) || name.split(/[\\/]/).includes("node_modules")) continue
    if (
      /\buseDraftMode\s*\(/.test(
        await Bun.file(join(serverDir, name))
          .text()
          .catch(() => ""),
      )
    )
      return true
  }
  return false
}

/** The warnings for what a files-only output drops: `isr` paths, `useDraftMode`, server routes, middleware and the rules only a server applies. */
export async function warnStatic(hamur: HamurContext): Promise<void> {
  const isr = await isrOnStatic(hamur)
  if (isr) buildLogger("hamur").warn(diagnostic("HAMUR_W2054", isr))
  if (await draftOnStatic(hamur)) buildLogger("hamur").warn(diagnostic("HAMUR_W2055", DRAFT_ON_STATIC))
  if (hamur.options.site.tenants?.length) buildLogger("hamur").warn(diagnostic("HAMUR_W2056", TENANTS_ON_STATIC))
  const dropped = await droppedByStatic(hamur)
  if (dropped.length)
    buildLogger("hamur").warn(
      diagnostic(
        "HAMUR_W2057",
        `The static preset serves files only; these are dropped:\n${dropped.map((line) => `  ${line}`).join("\n")}`,
      ),
    )
}

/** `_headers` and `_redirects` into `.output/public/` (no SPA fallback rule: misses get `404.html`), then the warnings of `warnStatic`; `limits: false` skips Cloudflare's file limits (`netlify-static`). */
export async function finalizeStatic(hamur: HamurContext, limits = true): Promise<void> {
  await writeRuleFiles(hamur, join(hamur.options.outputDir, "public"), limits)
  await warnStatic(hamur)
}
