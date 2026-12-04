import { expect, test } from "bun:test"
import type { Manifest } from "../build/context.ts"
import type { ManifestRoute } from "../app/route-manifest.ts"
import { parse } from "../shared/serialize.ts"
import { buildIdOf } from "./build-id.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"

const route = (name: string, path: string, children: LazyRoute[] = []): LazyRoute => ({
  name,
  path,
  children,
  component: async () => ({ default: name }),
})
const record = (name: string, path: string): ManifestRoute => ({
  name,
  path,
  file: `app/pages/${name}.ts`,
  component: `#hamur-chunk/${name}`,
  children: [],
})
const page = (path: string) => new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })
const payloadOf = (html: string) =>
  parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as Record<string, unknown>
const adapter = { render: async () => ({ body: "" }) } as never
const routes = [
  route("index", "/"),
  route("blog", "/blog", [route("blog-slug", "/blog/:slug")]),
  route("about", "/About"),
]
const routeManifest = {
  blog: [record("blog", "/blog")],
  about: [record("about", "/About")],
  café: [record("cafe", "/café")],
}
const manifest: Manifest = { entry: "/_hamur/client-entry-a.js", css: [], routes: {}, routeManifest }

test("the payload carries the route manifest records of the URL's first segment, and the build id of the manifest", async () => {
  const handler = createAppHandler({ routes, adapter, rootId: "r", manifest })
  const payload = payloadOf(await (await handler.fetch(page("/blog/hello"))).text())
  expect(payload.routes).toEqual(routeManifest.blog)
  expect(payload.buildId).toBe(await buildIdOf(manifest))
  expect(payloadOf(await (await handler.fetch(page("/"))).text()).routes).toEqual([])
})

test("the segment is read below app.baseURL, decoded, and lower-cased under app.caseSensitive false", async () => {
  const based = createAppHandler({
    routes: [...routes, route("cafe", "/café")],
    adapter,
    rootId: "r",
    manifest,
    baseURL: "/base/",
  })
  expect(payloadOf(await (await based.fetch(page("/base/blog"))).text()).routes).toEqual(routeManifest.blog)
  expect(payloadOf(await (await based.fetch(page("/base/caf%C3%A9"))).text()).routes).toEqual(routeManifest["café"])
  const folded = createAppHandler({ routes, adapter, rootId: "r", manifest, caseSensitive: false })
  expect(payloadOf(await (await folded.fetch(page("/about"))).text()).routes).toEqual(routeManifest.about)
})

test('under app.routeDiscovery "initial" the payload has no routes', async () => {
  const handler = createAppHandler({
    routes,
    adapter,
    rootId: "r",
    manifest: { entry: "/_hamur/client-entry-a.js", css: [], routes: {} },
  })
  expect(payloadOf(await (await handler.fetch(page("/blog/hello"))).text())).not.toHaveProperty("routes")
})
