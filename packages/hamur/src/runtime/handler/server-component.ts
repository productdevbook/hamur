import type { HeadInput, RouteRule } from "../../config/types.ts"
import { createError } from "../../app/error.ts"
import { eventInternals, type HamurEvent } from "../../server/event.ts"
import { appPath, cachedHandler, sha256 } from "../../server/cache.ts"
import { runHandler } from "../../server/handler.ts"
import { cacheSite } from "../../server/utils.ts"
import { HAMUR_E3069 } from "../../shared/diagnostics/client/HAMUR_E3069.ts"
import { fill } from "../../shared/diagnostics/row.ts"
import { isPrerender } from "../../shared/prerender.ts"
import {
  queryProps,
  serverComponentBody,
  serverComponentInput,
  serverComponentNameOf,
  type ServerComponentModule,
  type ServerComponentTable,
} from "../server-components.ts"
import {
  sealedPropsOpen,
  serverIslandCacheText,
  serverIslandInput,
  serverIslandNameOf,
  type ServerIslandTable,
} from "../server-islands.ts"
import type { Manifest } from "../../build/context.ts"
import { fromOtherBuild } from "../skew.ts"
import { cacheOptions, siteKey, type CachedHandler } from "./cache.ts"

/** What the server component and island endpoints read; they add the cached handlers they make, one per distinct cache setting for every name, to `componentCaches` and `islandCaches`. */
export interface ServerComponentContext {
  handlers: typeof componentHandlers | undefined
  serverComponents: ServerComponentTable
  serverIslands: ServerIslandTable
  /** `Manifest.serverStyles`: the stylesheets each endpoint answers in `css`. */
  serverStyles: Manifest["serverStyles"]
  dev: boolean
  buildId: Promise<string>
  componentCaches: Map<string, CachedHandler>
  islandCaches: Map<string, CachedHandler>
  skewOf: (event: HamurEvent, extra?: Record<string, string>) => Response
  withHeaders: (response: Response, added: Array<[string, string | false]>) => Response
  renderIsolated: (
    event: HamurEvent,
    id: string,
    module: ServerComponentModule,
    props: Record<string, unknown>,
  ) => Promise<{ html: string; head: HeadInput | undefined }>
}

/**
 * `/_hamur/components/<Name>`, public like a server route: route rules and server middleware have run; a name outside the
 * build's table answers 404, or the 409 to a client of another build, and a `GET` under `swr`/`cache` is kept by its URL, so the props are part of the key.
 */
export async function serverComponentRoute(
  context: ServerComponentContext,
  event: HamurEvent,
  request: Request,
  name: string,
  rule: RouteRule,
): Promise<Response> {
  const { handlers, serverComponents, dev, buildId, skewOf } = context
  if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "POST") {
    event.response.headers.set("allow", "GET, HEAD, POST")
    throw createError({ status: 405 })
  }
  if (!handlers || !serverComponents.has(name)) {
    if (fromOtherBuild(request, await buildId, dev)) return skewOf(event)
    throw createError({ status: 404, message: `Unknown server-only component ${name}` })
  }
  return handlers.component(context, event, request, rule)
}

export const componentHandlers = { component: serveComponent, island: serveIsland }

async function serveComponent(context: ServerComponentContext, event: HamurEvent, request: Request, rule: RouteRule) {
  const { componentCaches, buildId } = context
  if (request.method !== "POST") queryProps(event, eventInternals(event).maxBodySize)
  const options = request.method === "POST" || isPrerender(request) ? undefined : cacheOptions(rule, request)
  if (!options) return await componentAnswer(context, event)
  const id = JSON.stringify(options)
  let cached = componentCaches.get(id)
  if (!cached)
    componentCaches.set(
      id,
      (cached = cachedHandler(
        (fork) => componentAnswer(context, fork),
        { ...options, getKey: async (fork) => `component:${await buildId}:${siteKey(fork)}` },
        undefined,
        undefined,
        "cache:pages",
      )),
    )
  return await runHandler(cached, event)
}

/** The component `event` asks for by its path, on the request or a cache's fork of it. */
async function componentAnswer(context: ServerComponentContext, event: HamurEvent): Promise<Response> {
  const { serverComponents, serverStyles, dev } = context
  const name = serverComponentNameOf(appPath(event))!
  const module = await serverComponents.get(name)!()
  return renderAlone(
    context,
    event,
    `component:${name}`,
    module,
    await serverComponentInput(event, name, module, dev),
    serverStyles?.components[name] ?? [],
  )
}

/**
 * `/_hamur/islands/<Name>`, public like a server route: route rules and server middleware have run, page and route middleware
 * do not. A name outside the build's table answers 404, and to a client of another build that name or sealed props that do
 * not open answer 409. A `GET` under `swr`/`cache` is kept by its URL, so by its sealed props, and
 * renders on the cache's fork without the request's cookies; any other answer without a `cache-control` of its own is `private, no-store`.
 */
export async function serverIslandRoute(
  context: ServerComponentContext,
  event: HamurEvent,
  request: Request,
  name: string,
  rule: RouteRule,
): Promise<Response> {
  const { handlers, serverIslands, dev, buildId, skewOf } = context
  if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "POST") {
    event.response.headers.set("allow", "GET, HEAD, POST")
    throw createError({ status: 405 })
  }
  if (!handlers || !serverIslands.has(name)) {
    if (fromOtherBuild(request, await buildId, dev)) return skewOf(event)
    throw createError({ status: 404, message: fill(HAMUR_E3069.code, HAMUR_E3069.message, { name }) })
  }
  return handlers.island(context, event, request, name, rule)
}

async function serveIsland(
  context: ServerComponentContext,
  event: HamurEvent,
  request: Request,
  name: string,
  rule: RouteRule,
) {
  const { islandCaches, dev, buildId, skewOf, withHeaders } = context
  const limit = eventInternals(event).maxBodySize
  if (request.method !== "POST") {
    queryProps(event, limit, "p")
    queryProps(event, limit)
  }
  if (fromOtherBuild(request, await buildId, dev) && !(await sealedPropsOpen(event, name, await buildId, limit)))
    return skewOf(event)
  const options = request.method === "POST" || isPrerender(request) ? undefined : cacheOptions(rule, request)
  if (!options) {
    const response = await islandAnswer(context, event)
    return response.headers.has("cache-control")
      ? response
      : withHeaders(response, [["cache-control", "private, no-store"]])
  }
  const id = JSON.stringify(options)
  let cached = islandCaches.get(id)
  if (!cached)
    islandCaches.set(
      id,
      (cached = cachedHandler(
        (fork) => islandAnswer(context, fork),
        {
          ...options,
          getKey: async (fork) => {
            const asked = serverIslandNameOf(appPath(fork))!
            const props = await sha256(await serverIslandCacheText(fork, asked, await buildId))
            return `island:${await buildId}:${cacheSite(fork)}:${asked}:${props}`
          },
        },
        undefined,
        undefined,
        "cache:pages",
      )),
    )
  return await runHandler(cached, event)
}

/** The island `event` asks for by its path, on the request or a cache's fork of it. */
async function islandAnswer(context: ServerComponentContext, event: HamurEvent): Promise<Response> {
  const { serverIslands, serverStyles, dev, buildId } = context
  const name = serverIslandNameOf(appPath(event))!
  const module = await serverIslands.get(name)!()
  return renderAlone(
    context,
    event,
    `island:${name}`,
    module,
    await serverIslandInput(event, name, module, await buildId, dev, eventInternals(event).maxBodySize),
    serverStyles?.islands[name] ?? [],
  )
}

/** A server-only component or a server island alone, rendered by the adapter as a one-entry tree with no nonce, since its HTML goes into another document. */
async function renderAlone(
  { renderIsolated }: ServerComponentContext,
  event: HamurEvent,
  id: string,
  module: ServerComponentModule,
  props: Record<string, unknown>,
  css: readonly string[],
): Promise<Response> {
  const { html, head } = await renderIsolated(event, id, module, props)
  const headers = new Headers(event.response.headers)
  headers.set("content-type", "application/json; charset=utf-8")
  return new Response(event.method === "HEAD" ? null : serverComponentBody(html, css, head), {
    status: event.response.status,
    headers,
  })
}
