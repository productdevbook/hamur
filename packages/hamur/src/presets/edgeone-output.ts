import { cp, rm } from "node:fs/promises"
import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { assetsPath } from "../build/asset-name.ts"
import { buildLogger } from "../log/index.ts"
import { routeRuleKeys } from "../shared/route-rules.ts"
import { guardedPaths, rateLimitInMemory } from "./access-rules.ts"
import { headerGuard, PLAIN_PATH, splitCacheHeaders } from "./guard-patterns.ts"
import { functionHeaderWarnings, IMMUTABLE, ruleHeaders, vercelSource } from "./vercel-output.ts"
import { underAccessRule } from "./rule-files.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const FUNCTION_DIR = "cloud-functions/ssr-node"
const HANDLER = `import { handler } from "./server/index.mjs";

export default handler;
`
const REVALIDATE = "public, max-age=0, must-revalidate"
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** The routes of `ssr-node/config.json` in Vercel's syntax (RE2 `src`, `headers`, `continue`, `handle`): headers, then the files, then the function; redirects stay in the function, since a route `Location` cannot carry the request query. */
export function edgeOneRoutes(hamur: HamurContext): unknown[] {
  const { baseURL } = hamur.options.app
  const base = escapeRegex(baseURL.replace(/\/+$/, ""))
  const assets = assetsPath(hamur)
  const { securityHeaders } = hamur.options.server
  const guarded = underAccessRule(hamur)
  const guard = headerGuard(hamur)
  const rules = routeRuleKeys(hamur.routeRules).filter(
    ({ method, pattern, rule }) =>
      method === undefined && rule !== undefined && !/\s/.test(pattern) && !guarded(pattern),
  )
  const routes: unknown[] = []
  if (Object.keys(securityHeaders).length)
    routes.push({ src: "^/.*$", headers: { ...securityHeaders }, continue: true })
  if (assets && !guard?.meets(`/${assets}**`) && !guardedPaths(hamur).some((path) => path.startsWith(assets))) {
    const dir = `${base}/${escapeRegex(assets.replace(/\/$/, ""))}`
    const below = guard ? PLAIN_PATH : "/.+"
    routes.push(
      { src: `^${dir}${below}$`, headers: { "cache-control": IMMUTABLE }, continue: true },
      { src: `^${dir}/data${below}$`, headers: { "cache-control": REVALIDATE }, continue: true },
    )
  }
  for (const { pattern, rule } of rules) {
    const headers = ruleHeaders(rule!)
    const { cache, others } = guard ? splitCacheHeaders(headers) : { cache: {}, others: headers }
    if (Object.keys(others).length)
      routes.push({ src: vercelSource(pattern, baseURL), headers: others, continue: true })
    if (guard && !guard.meets(pattern) && Object.keys(cache).length)
      routes.push({ src: `^${guard.plain(pattern)}$`, headers: cache, continue: true })
  }
  routes.push({ handle: "filesystem" }, { src: "^/.*$" })
  return routes
}

/** `.edgeone/`: `assets/` (the public files under the base path) and `cloud-functions/ssr-node/` (`handler.js` beside the server bundle in `server/`, `package.json` and `config.json`). */
export async function finalizeEdgeOnePages(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "edgeone-pages")
  const { rootDir, outputDir } = hamur.options
  const dir = join(rootDir, ".edgeone")
  await rm(dir, { recursive: true, force: true })
  const base = hamur.options.app.baseURL.replace(/^\/+|\/+$/g, "")
  await cp(join(outputDir, "public"), join(dir, "assets", ...base.split("/").filter(Boolean)), { recursive: true })
  const func = join(dir, FUNCTION_DIR)
  const server = join(outputDir, "server")
  await cp(server, join(func, "server"), { recursive: true, filter: (source) => !source.endsWith(".map") })
  await Bun.write(join(func, "handler.js"), HANDLER)
  await Bun.write(
    join(func, "package.json"),
    `${JSON.stringify({ name: "hamur-edgeone-ssr-node", private: true, type: "module", version: "1.0.0" }, null, 2)}\n`,
  )
  await Bun.write(
    join(func, "config.json"),
    `${JSON.stringify({ version: 3, routes: edgeOneRoutes(hamur) }, null, 2)}\n`,
  )
  const log = buildLogger("hamur")
  for (const warning of functionHeaderWarnings(hamur, "edgeone-pages")) log.warn(diagnostic("HAMUR_W2068", warning))
}
