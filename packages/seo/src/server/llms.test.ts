import { afterAll, beforeEach, expect, mock, test } from "bun:test"
import { createAppHandler } from "../../../hamur/src/runtime/handler.ts"
import { memoryDriver } from "../../../hamur/src/server/storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../../../hamur/src/server/storage/index.ts"
import { setTenantResolver } from "../../../hamur/src/server/tenant-source.ts"
import { siteBase } from "../../../hamur/src/shared/site.ts"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import { useSiteConfig, type HamurEvent } from "hamur/server"

mock.module("#hamur/seo/llms", () => ({
  baseURL: "/",
  trailingSlash: "ignore",
  title: undefined,
  description: undefined,
  exclude: [],
  caseSensitive: true,
}))
mock.module("#hamur/seo/sitemap", () => ({
  alternates: {},
  baseURL: "/",
  chunkSize: 1000,
  paths: [],
  signature: "s",
  sources: [],
  modules: [
    {
      name: "pages",
      load: async () => ({ default: (event: HamurEvent) => [{ loc: `/of-${useSiteConfig(event).tenant}` }] }),
    },
  ],
}))
const { llmsTxt } = await import("./llms.ts")

beforeEach(() => void mountStorage("cache", memoryDriver()))
afterAll(async () => {
  setTenantResolver(undefined)
  await unmountStorage("cache")
})

test("two tenants of one url and name have an /llms.txt each", async () => {
  const page = (path: string) => ({ name: path, path, children: [], component: async () => ({ default: path }) })
  const handler = createAppHandler({
    routes: [page("/of-a"), page("/of-b")],
    adapter: { render: async () => ({ body: "<p>page</p>" }) },
    rootId: "r",
    runtime: { name: "bun" },
    site: siteBase(
      {
        url: "https://example.com",
        tenants: ["a", "b"].map((id) => ({ id, hosts: [`${id}.com`], url: "https://shop.com", name: "Shop" })),
      },
      "production",
    ),
    siteEnv: {},
    server: { logLevel: "silent" },
    serverRoutes: rawRoutes([{ name: "llms", path: "/llms.txt", handler: async () => ({ default: llmsTxt }) }]),
  } as unknown as Parameters<typeof createAppHandler>[0])
  const listed = async (host: string) =>
    (await (await handler.fetch(new Request(`http://${host}/llms.txt`))).text()).match(/of-[ab]/)?.[0]
  expect([await listed("a.com"), await listed("b.com"), await listed("a.com")]).toEqual(["of-a", "of-b", "of-a"])
})
