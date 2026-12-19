import { expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { defineMiddleware, type HamurEvent } from "hamur/server"
import { createAppHandler } from "../../../../hamur/src/runtime/handler.ts"
import type { RequestStore } from "../../../../hamur/src/server/context.ts"
import { siteBase, type SiteInput } from "../../../../hamur/src/shared/site.ts"
import { inviteSite, siteById } from "./site.ts"

interface Given {
  site?: SiteInput
  origin?: string
  server?: { trustProxy?: boolean; allowedHosts?: string[] }
}

const answer = async (
  { site = {}, origin, server = {} }: Given,
  host: string,
  headers: Record<string, string> = {},
  read: (event: HamurEvent) => unknown = inviteSite,
) => {
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    runtime: { name: "bun" },
    asyncContext: () => new AsyncLocalStorage<RequestStore>(),
    site: siteBase(site, "production"),
    siteEnv: {},
    server: { logLevel: "silent", ...server },
    ...(origin === undefined ? {} : { origin }),
    serverRoot: [
      {
        door: "server/index.ts",
        kind: "app",
        server: {
          middleware: [defineMiddleware(async ({ event }) => Response.json(await read(event)))],
        },
      },
    ],
  } as unknown as Parameters<typeof createAppHandler>[0])
  return (await handler.fetch(new Request(`https://${host}/`, { headers }))).json()
}

const FORWARDED = { "x-forwarded-host": "www.example.com", "x-forwarded-proto": "https" }

test("a link is made of site.url, the public origin or a host server.allowedHosts names, never of the Host alone", async () => {
  const site = { url: "https://example.com", name: "Example" }
  expect(await answer({ site }, "evil.test")).toEqual({ origin: "https://example.com", name: "Example" })
  expect(await answer({ origin: "https://app.test" }, "evil.test")).toEqual({
    origin: "https://app.test",
    name: "app.test",
  })
  expect(await answer({}, "evil.test")).toEqual({ name: "evil.test" })
  expect(await answer({ site: { name: "Example" } }, "evil.test")).toEqual({ name: "Example" })
  const server = { allowedHosts: ["www.example.com", "10.0.0.5"] }
  expect(await answer({ server }, "www.example.com")).toMatchObject({ origin: "https://www.example.com" })
})

test("a forwarded host counts only behind a trusted proxy and when the list names it", async () => {
  const allowedHosts = ["www.example.com", "10.0.0.5"]
  expect(await answer({ server: { allowedHosts, trustProxy: true } }, "10.0.0.5", FORWARDED)).toMatchObject({
    origin: "https://www.example.com",
  })
  expect(await answer({ server: { allowedHosts } }, "10.0.0.5", FORWARDED)).toMatchObject({
    origin: "https://10.0.0.5",
  })
  expect(await answer({ server: { trustProxy: true } }, "10.0.0.5", FORWARDED)).not.toHaveProperty("origin")
})

test("a tenant's link is to its own url", async () => {
  const tenants = [{ hosts: ["a.test"], url: "https://a.test", name: "A" }]
  const site = { url: "https://example.com", tenants }
  expect(await answer({ site }, "a.test")).toEqual({ origin: "https://a.test", name: "A" })
})

test("a tenant's admin finds the base site at site.url, else at the public origin, and never at the Host", async () => {
  const tenants = [{ id: "a", hosts: ["a.test"], url: "https://a.test", name: "A" }]
  const base = (given: Given) => answer(given, "a.test", {}, (event) => siteById(event, "base"))
  const origin = "https://app.test"
  expect(await base({ site: { url: "https://example.com", name: "Example", tenants }, origin })).toEqual({
    url: "https://example.com",
    name: "Example",
  })
  expect(await base({ site: { tenants }, origin })).toEqual({ url: origin })
  expect(await base({ site: { tenants } })).toEqual({})
  expect(await answer({ site: { tenants }, origin }, "app.test", {}, (event) => siteById(event, "a"))).toEqual({
    url: "https://a.test",
    name: "A",
  })
})
