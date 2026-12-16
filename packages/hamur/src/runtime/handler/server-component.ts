import type { HeadInput, RouteRule } from "../../config/types.ts"
import { createError } from "../../app/error.ts"
import { eventInternals, type HamurEvent } from "../../server/event.ts"
import { cachedHandler, sha256 } from "../../server/cache.ts"
import { runHandler } from "../../server/handler.ts"
import { getRequestURL } from "../../server/utils.ts"
import { HAMUR_E3069 } from "../../shared/diagnostics/client/HAMUR_E3069.ts"
import { fill } from "../../shared/diagnostics/row.ts"
import { isPrerender } from "../../shared/prerender.ts"
import {
  queryProps,
  serverComponentBody,
  serverComponentInput,
  type ServerComponentModule,
  type ServerComponentTable,
} from "../server-components.ts"
import { sealedPropsOpen, serverIslandCacheText, serverIslandInput, type ServerIslandTable } from "../server-islands.ts"
import type { Manifest } from "../../build/context.ts"
import { fromOtherBuild } from "../skew.ts"
import { cacheOptions, siteKey, type CachedHandler } from "./cache.ts"

/** What the server component and island endpoints read; they add the cached handlers they make to `componentCaches` and `islandCaches`. */
export interface ServerComponentContext {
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
  const { serverComponents, componentCaches, dev, buildId, skewOf } = context
  if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "POST") {
    event.response.headers.set("allow", "GET, HEAD, POST")
    throw createError({ status: 405 })
  }
  const load = serverComponents.get(name)
  if (!load) {
    if (fromOtherBuild(request, await buildId, dev)) return skewOf(event)
    throw createError({ status: 404, message: `Unknown server-only component ${name}` })
  }
  const limit = eventInternals(event).maxBodySize
  if (request.method !== "POST") queryProps(event, limit)
  const answer = async (on: HamurEvent) => {
    const module = await load()
    return renderAlone(
      context,
      on,
      `component:${name}`,
      module,
      await serverComponentInput(on, name, module, dev, limit),
      context.serverStyles?.components[name] ?? [],
    )
  }
  const options = request.method === "POST" || isPrerender(request) ? undefined : cacheOptions(rule, request)
  if (!options) return await answer(event)
  const id = JSON.stringify(options)
  let cached = componentCaches.get(id)
  if (!cached)
    componentCaches.set(
      id,
      (cached = cachedHandler(
        answer,
        { ...options, getKey: async (fork) => `component:${await buildId}:${siteKey(fork)}` },
        undefined,
        undefined,
        "cache:pages",
      )),
    )
  return await runHandler(cached, event)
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
  const { serverIslands, islandCaches, dev, buildId, skewOf, withHeaders } = context
  if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "POST") {
    event.response.headers.set("allow", "GET, HEAD, POST")
    throw createError({ status: 405 })
  }
  const load = serverIslands.get(name)
  if (!load) {
    if (fromOtherBuild(request, await buildId, dev)) return skewOf(event)
    throw createError({ status: 404, message: fill(HAMUR_E3069.code, HAMUR_E3069.message, { name }) })
  }
  const limit = eventInternals(event).maxBodySize
  if (request.method !== "POST") {
    queryProps(event, limit, "p")
    queryProps(event, limit)
  }
  if (fromOtherBuild(request, await buildId, dev) && !(await sealedPropsOpen(event, name, await buildId, limit)))
    return skewOf(event)
  const answer = async (on: HamurEvent) => {
    const module = await load()
    return renderAlone(
      context,
      on,
      `island:${name}`,
      module,
      await serverIslandInput(on, name, module, await buildId, dev, limit),
      context.serverStyles?.islands[name] ?? [],
    )
  }
  const options = request.method === "POST" || isPrerender(request) ? undefined : cacheOptions(rule, request)
  if (!options) {
    const response = await answer(event)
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
        answer,
        {
          ...options,
          getKey: async (fork) =>
            `island:${await buildId}:${getRequestURL(fork).host}:${name}:${await sha256(await serverIslandCacheText(fork, name, await buildId))}`,
        },
        undefined,
        undefined,
        "cache:pages",
      )),
    )
  return await runHandler(cached, event)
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
