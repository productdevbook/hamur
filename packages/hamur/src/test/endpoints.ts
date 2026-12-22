import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { defineMiddleware } from "../app/server-function.ts"
import { eventInternals, type HamurEvent } from "../server/event.ts"
import { toResponse } from "../server/handler.ts"
import { createServerRouter, type ServerRouter } from "../server/routes.ts"
import { stripBase } from "../shared/url.ts"

export type EndpointHandler = (event: HamurEvent) => unknown

type BunTest = typeof import("bun:test")

interface Endpoint {
  router: ServerRouter
  handler: EndpointHandler
  once: boolean
}

interface EndpointState {
  endpoints: Endpoint[]
  registered: boolean
}

const KEY = Symbol.for("hamur.test.endpoints")
const shared = globalThis as typeof globalThis & { [KEY]?: EndpointState }
const state: EndpointState = (shared[KEY] ??= { endpoints: [], registered: false })

const bunTest: BunTest | undefined =
  typeof Bun !== "undefined" && !process.env.VITEST ? await import("bun:test") : undefined

const shown = (value: unknown) =>
  typeof value === "string" ? JSON.stringify(value) : value === null ? "null" : typeof value

function endAtFile(): void {
  if (state.registered || !bunTest) return
  try {
    bunTest.afterAll(() => {
      state.endpoints.length = 0
      state.registered = false
    })
    state.registered = true
  } catch {
    // Bun refuses a hook inside a running test; the registration then ends with its remover.
  }
}

/** Answers the request-bound fetch of a render, and every request of a mounted page, for `path` before the app's routes. */
export function registerEndpoint(
  path: string,
  handler: EndpointHandler | { method?: string; handler: EndpointHandler; once?: boolean },
): () => void {
  if (typeof Bun === "undefined" || process.env.VITEST)
    throw new DiagnosticError(
      "HAMUR_E1330",
      diagnostic("HAMUR_E1330", { subject: "hamur/test: registerEndpoint", advice: "" }),
    )
  if (typeof path !== "string" || !path.startsWith("/"))
    throw new DiagnosticError(
      "HAMUR_E1340",
      diagnostic("HAMUR_E1340", {
        function: "registerEndpoint",
        problem: `needs a route pattern such as "/api/x" (got ${shown(path)})`,
      }),
    )
  const options: { method?: string; handler: EndpointHandler; once?: boolean } =
    typeof handler === "function" ? { handler } : handler
  if (typeof options?.handler !== "function")
    throw new DiagnosticError(
      "HAMUR_E1340",
      diagnostic("HAMUR_E1340", {
        function: "registerEndpoint",
        problem: `needs a function of the event or { handler } (got ${shown(handler)})`,
      }),
    )
  const method = (options.method ?? "*").toUpperCase()
  const route = {
    name: path,
    path,
    method,
    fn: { id: "", name: "", file: "", export: "", raw: false },
    handler: async () => ({}),
  }
  const endpoint: Endpoint = {
    router: createServerRouter([route]),
    handler: options.handler,
    once: options.once === true,
  }
  state.endpoints.push(endpoint)
  endAtFile()
  return () => {
    const index = state.endpoints.indexOf(endpoint)
    if (index !== -1) state.endpoints.splice(index, 1)
  }
}

/** The first request step of the test preload's server entry: the last registered endpoint that matches answers, and a `once` one is spent. */
export const endpointStep = defineMiddleware(({ event }) => {
  if (!state.endpoints.length) return undefined
  const path = stripBase(event.url.pathname, eventInternals(event).settings.baseURL ?? "/")
  if (path === undefined) return undefined
  for (let index = state.endpoints.length - 1; index >= 0; index--) {
    const endpoint = state.endpoints[index]!
    const match = endpoint.router.match(path, event.request.method)
    if (!match) continue
    if (endpoint.once) state.endpoints.splice(index, 1)
    event.params = match.params
    return Promise.resolve(endpoint.handler(event)).then((value) => toResponse(value, event))
  }
  return undefined
})
