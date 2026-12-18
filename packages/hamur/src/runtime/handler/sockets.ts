import type { ServerRuntimeConfig } from "../../server/config.ts"
import type { LazyServerRoute } from "../../server/routes.ts"
import type { SyncedStore } from "../../server/synced-state.ts"
import type { Platform } from "./response.ts"
import {
  createEvent,
  eventStage,
  type CreateEventOptions,
  type EventTelemetry,
  type RuntimeInfo,
} from "../../server/event.ts"
import {
  socketBinding,
  type SocketBinding,
  type WebSocketHooks,
  type WebSocketOptions,
} from "../../server/websocket.ts"
import { functionInternals, isServerFunction, setFunctionFailure } from "../function.ts"
import { failInProcess, type ServerFunctionContext } from "./server-function.ts"
import { resolveRequestTenant, type TenantResolver } from "../../server/tenant-source.ts"

/**
 * What a socket route outside a request reads: the event options, the socket routes, the synced state route and the
 * server start, with the public origin and the run-time config read when the socket opens.
 */
export interface SocketsContext {
  baseURL: string
  runtime: RuntimeInfo
  telemetry: EventTelemetry
  server: Pick<CreateEventOptions, "trustProxy" | "requestIP" | "allowedHosts" | "maxBodySize">
  readonly publicOrigin: string | undefined
  readonly resolvedConfig: ServerRuntimeConfig | undefined
  readonly tenants: TenantResolver | undefined
  synced: { path: string } | undefined
  serverRoutes: LazyServerRoute[]
  serverFunctionContext: ServerFunctionContext
  syncedHooks: (store?: SyncedStore) => WebSocketHooks & WebSocketOptions
  setup: (env: unknown) => void
  ready: () => Promise<void>
}

/** The hooks of the socket route `path` with an event of `request`, `params` and `context`, for the cloudflare socket object, which runs no request step but the tenant's; a failing tenant source rejects with a 503. */
export async function socketRoute(
  sockets: SocketsContext,
  path: string,
  request: Request,
  params: Record<string, string | string[]>,
  context: Record<string, unknown>,
  platform: Pick<Platform, "waitUntil"> & { env?: unknown; synced?: SyncedStore } = {},
): Promise<SocketBinding | undefined> {
  const { baseURL, runtime, telemetry, server, synced, serverFunctionContext, syncedHooks, setup, ready } = sockets
  setup(platform.env)
  await ready()
  const hooks = synced && path === synced.path ? syncedHooks(platform.synced) : await routeSocket(sockets, path)
  if (!hooks) return undefined
  const event = createEvent(request, {
    params,
    telemetry,
    runtime: platform.env === undefined ? runtime : { ...runtime, env: platform.env as RuntimeInfo["env"] },
    trustProxy: server.trustProxy,
    requestIP: server.requestIP,
    allowedHosts: server.allowedHosts,
    origin: sockets.publicOrigin,
    maxBodySize: server.maxBodySize,
    runtimeConfig: sockets.resolvedConfig,
    baseURL,
    waitUntil: platform.waitUntil,
  })
  await resolveRequestTenant(sockets.tenants, event)
  Object.assign(event.context, context)
  setFunctionFailure(event, failInProcess(serverFunctionContext, event))
  eventStage(event).route = path
  return socketBinding(hooks, event, path)
}

async function routeSocket(
  sockets: SocketsContext,
  path: string,
): Promise<(WebSocketHooks & WebSocketOptions) | undefined> {
  const { serverRoutes } = sockets
  const route = serverRoutes.find((entry) => entry.path === path && entry.fn.websocket)
  const fn = route && (await route.handler()).default
  if (!isServerFunction(fn)) return undefined
  return (functionInternals(fn).options as { websocket?: WebSocketHooks & WebSocketOptions }).websocket
}

/** The checked `websocket` options of every socket route, for the per-server settings of the bun preset. */
export async function socketOptions(sockets: SocketsContext): Promise<WebSocketOptions[]> {
  const { serverRoutes } = sockets
  const found: WebSocketOptions[] = []
  for (const route of serverRoutes) {
    if (!route.fn.websocket) continue
    const fn = (await route.handler()).default
    const options = isServerFunction(fn)
      ? (functionInternals(fn).options as { websocket?: WebSocketOptions }).websocket
      : undefined
    if (options) found.push(options)
  }
  return found
}
