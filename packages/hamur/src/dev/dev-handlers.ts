import { DiagnosticError } from "../shared/diagnostics/index.ts"
import { resolve } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { ConfigError, shownPath } from "../config/errors.ts"
import { kitState } from "../kit/context.ts"
import type { DevHandler } from "../kit/dev.ts"
import { buildLogger } from "../log/index.ts"
import { stripBase } from "../shared/url.ts"
import { crossSiteResponse } from "./hosts.ts"
import { openInEditorEndpoint } from "../runtime/overlay.ts"
import { withOverlay } from "./overlay.ts"

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])

export interface DevHandlerEntry {
  route: string
  handler: DevHandler
  /** What the error line names after the route: the config file, the adding module, or the adapter whose hook added it. */
  source: string
}

/** The files of `devServer.handlers`, absolute, in config order. */
export const devHandlerFiles = (hamur: HamurContext): string[] =>
  hamur.options.devServer.handlers.map(({ handler }) => resolve(hamur.options.rootDir, handler))

/** The config's handlers (their files imported), then those modules added, in call order. */
export async function loadDevHandlers(hamur: HamurContext): Promise<DevHandlerEntry[]> {
  const { rootDir, devServer } = hamur.options
  const entries: DevHandlerEntry[] = []
  const files = devHandlerFiles(hamur)
  for (const [index, { route }] of devServer.handlers.entries()) {
    const file = files[index]!
    const shown = shownPath(rootDir, file)
    const handler = ((await import(file)) as { default?: unknown }).default
    if (typeof handler !== "function")
      throw new ConfigError(
        "HAMUR_E1176",
        `devServer.handlers[${index}].handler ${shown} has no default export function`,
      )
    entries.push({ route, handler: handler as DevHandler, source: shown })
  }
  for (const { route, handler, module, adapter } of kitState(hamur).devHandlers)
    entries.push({ route, handler, source: adapter ? `adapter ${adapter}` : module ? `module ${module}` : "module" })
  return entries
}

/** True when `path` is `route` or below it, on a segment boundary: `/__mock/` and `/__mock` match `/__mock` and `/__mock/a`, not `/__mockery`. */
export function matchesRoute(route: string, path: string): boolean {
  const prefix = route.replace(/\/+$/, "")
  return path === prefix || path.startsWith(`${prefix}/`)
}

/** The first handler whose route matches and that returns a `Response`; one that throws answers 500. */
export async function serveDevHandler(
  entries: DevHandlerEntry[],
  request: Request,
  baseURL: string,
  isCrossSite: (request: Request) => boolean = () => false,
): Promise<Response | undefined> {
  if (!entries.length) return undefined
  const path = stripBase(new URL(request.url).pathname, baseURL)
  if (path === undefined) return undefined
  const unsafe = !SAFE_METHODS.has(request.method)
  let checked = false
  for (const { route, handler, source } of entries) {
    if (!matchesRoute(route, path)) continue
    if (unsafe && !checked) {
      checked = true
      if (isCrossSite(request)) return crossSiteResponse(new URL(request.url).pathname)
    }
    try {
      const response = await handler(
        request.method === "GET" || request.method === "HEAD" || request.body === null ? request : request.clone(),
      )
      if (response === undefined) continue
      if (!(response instanceof Response))
        throw new DiagnosticError("HAMUR_E1311", "it returned neither a Response nor undefined")
      return response
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      buildLogger("hamur").error(`dev handler ${route} (${source}) threw: ${message}`)
      const page = new Response(`<!doctype html><html><body></body></html>`, {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
      })
      if (request.headers.get("accept")?.includes("text/html"))
        return withOverlay(page, error, undefined, [], [], openInEditorEndpoint(baseURL))
      return new Response(message, {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      })
    }
  }
  return undefined
}
