import { mock } from "bun:test"
import type { HandlerContext, HamurEvent } from "hamur/server"
import { configureAppKey } from "../../hamur/src/server/crypto/app-key.ts"
import { createEvent } from "../../hamur/src/server/event.ts"

export const APP = "https://app.test"

/** The build's `#hamur/auth/*` templates, for importing the presets in process; call before importing them. */
export function mockAuthTemplates(oauth: Record<string, Record<string, unknown>> = {}): void {
  mock.module("#hamur/auth/guards", () => ({ baseURL: "/", redirect: { login: "/login", home: "/" } }))
  mock.module("#hamur/auth/oauth", () => ({ oauth }))
  configureAppKey(Buffer.from(new Uint8Array(32).fill(7)).toString("base64url"), { dev: false, warn: () => {} })
}

export async function fixture<T = Record<string, unknown>>(name: string): Promise<T> {
  return Bun.file(new URL(`./fixtures/oauth/${name}.json`, import.meta.url)).json() as Promise<T>
}

export interface Seen {
  host: string
  path: string
  method: string
  headers: Headers
  body: string
}

/**
 * A `Bun.serve` stub provider: while it runs, `fetch` of any other host goes to it as `/<host><path>`, so a preset's fixed
 * provider URLs reach the stub; `answer` gets each request it receives.
 */
export function providerStub(answer: (seen: Seen) => Response | Promise<Response>): {
  seen: Seen[]
  stop(): Promise<void>
} {
  const seen: Seen[] = []
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const url = new URL(request.url)
      const [, host = "", ...rest] = url.pathname.split("/")
      const entry: Seen = {
        host,
        path: `/${rest.join("/")}${url.search}`,
        method: request.method,
        headers: request.headers,
        body: await request.text(),
      }
      seen.push(entry)
      return answer(entry)
    },
  })
  const original = globalThis.fetch
  const stub = server.url.origin
  globalThis.fetch = Object.assign((input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input)
    return original(`${stub}/${url.host}${url.pathname}${url.search}`, input instanceof Request ? input : init)
  }, original)
  return {
    seen,
    async stop() {
      globalThis.fetch = original
      await server.stop(true)
    },
  }
}

export function event(path: string, init: RequestInit = {}, runtimeConfig: Record<string, unknown> = {}): HamurEvent {
  return createEvent(new Request(`${APP}${path}`, init), { runtimeConfig: { public: {}, ...runtimeConfig } })
}

export type Body = (input: unknown, ctx: HandlerContext) => Promise<unknown>

/** What the handler body answered, or the error it threw. */
export async function run(body: Body, at: HamurEvent): Promise<unknown> {
  return body(undefined, { event: at, signal: at.request.signal, context: {}, clientContext: {} }).catch(
    (error: unknown) => error,
  )
}

/** The flow cookie pair (`__Host-hamur-oauth-<h>`) the event's answer sets, for the callback's `cookie` header. */
export function flowCookie(at: HamurEvent): string {
  return at.response.headers
    .getSetCookie()
    .find((line) => line.startsWith("__Host-hamur-oauth-"))!
    .split(";")[0]!
}

/** Runs the start of a flow and gives the provider URL it redirects to and the flow cookie. */
export async function start(
  body: Body,
  path: string,
  runtimeConfig: Record<string, unknown> = {},
): Promise<{ location: URL; cookie: string }> {
  const at = event(path, {}, runtimeConfig)
  const answer = (await run(body, at)) as Response
  if (!(answer instanceof Response)) throw answer
  return { location: new URL(answer.headers.get("location")!), cookie: flowCookie(at) }
}
