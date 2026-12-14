import { afterEach, expect, spyOn, test } from "bun:test"
import { deploymentHeaders, fetchData, setBuildId, setDeploymentId } from "../app/data.ts"
import { createFixedSource } from "../app/fixed-params.ts"
import { loadRouteManifest } from "../app/route-manifest.ts"
import { buildHeaders, createAppUpdate } from "../app/app-update.ts"
import type { AppContext } from "../app/app.ts"
import type { AppHooks } from "../app/hooks.ts"
import { createHooks } from "../hooks/index.ts"
import { serverFunctionStub } from "../app/server-function-call.ts"
import { buildIdOf } from "./build-id.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"
import type { Manifest } from "../build/context.ts"
import { stringify } from "../shared/serialize.ts"

const base: Manifest = {
  publicPath: "/_hamur/",
  entry: "/_hamur/entry-a.js",
  css: ["/_hamur/app-b.css"],
  routes: {},
  importMap: { "#hamur-chunk/entry": "/_hamur/entry-a.js" },
}
const route: LazyRoute = { name: "index", path: "/", children: [], component: async () => ({ default: "index" }) }
const adapter = { render: async () => ({ body: "<p>hi</p>" }) }

const page = async (manifest: Manifest, dev = false) => {
  const handler = createAppHandler({
    routes: [route],
    adapter,
    rootId: "r",
    manifest,
    dev,
    server: { logLevel: "silent" },
  } as never)
  return (await handler.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))).text()
}

afterEach(() => {
  setBuildId(undefined)
  setDeploymentId(undefined)
})

test("a manifest with a deployment id writes ?dpl= on the import map, the entry script, the modulepreload and stylesheet links, and payload.deploymentId", async () => {
  const html = await page({ ...base, deploymentId: "dpl_1" })
  expect(html).toContain('"#hamur-chunk/entry":"/_hamur/entry-a.js?dpl=dpl_1"')
  expect(html).toContain('<script type="module" src="/_hamur/entry-a.js?dpl=dpl_1"')
  expect(html).toContain('<link rel="modulepreload" href="/_hamur/entry-a.js?dpl=dpl_1"')
  expect(html).toContain('<link rel="stylesheet" href="/_hamur/app-b.css?dpl=dpl_1"')
  expect(html).toContain('"deploymentId":"dpl_1"')
})

test("without a deployment id the document has no dpl and no deploymentId, and the build id ignores the id", async () => {
  const html = await page(base)
  expect(html).not.toContain("dpl=")
  expect(html).not.toContain("deploymentId")
  expect(await buildIdOf({ ...base, deploymentId: "dpl_1" })).toBe(await buildIdOf(base))
  expect(await buildIdOf(base)).toBe(
    new Bun.CryptoHasher("sha256").update(JSON.stringify(base)).digest("hex").slice(0, 16),
  )
})

test("hamur dev never pins", async () => {
  expect(await page({ ...base, deploymentId: "dpl_1" }, true)).not.toContain("dpl=")
})

function sentHeaders() {
  const sent: Array<{ url: string; header: string | null }> = []
  const spy = spyOn(globalThis, "fetch").mockImplementation((async (input: string, init?: RequestInit) => {
    sent.push({ url: String(input), header: new Headers(init?.headers).get("x-deployment-id") })
    return new Response("{}", { headers: { "content-type": "application/json" } })
  }) as unknown as typeof fetch)
  return { sent, restore: () => spy.mockRestore() }
}

test("x-deployment-id is on each fetch of Hamur's own: function, payload file, route manifest, params file", async () => {
  const { sent, restore } = sentHeaders()
  try {
    setDeploymentId("dpl_1")
    expect(deploymentHeaders()).toEqual({ "x-deployment-id": "dpl_1" })
    await serverFunctionStub("id", { method: "POST", url: "/_hamur/fn/id" })("x").catch(() => undefined)
    await fetchData("/_payload.json").catch(() => undefined)
    await loadRouteManifest("/_hamur/routes/a.json").catch(() => undefined)
    await Promise.resolve(
      createFixedSource(
        "/",
        "/_hamur/",
        "b1",
      )({ name: "r", path: "/r", children: [], fixedParams: true, component: async () => ({ default: "r" }) } as never),
    ).catch(() => undefined)
    expect(sent.map(({ url, header }) => [url, header])).toEqual([
      ["/_hamur/fn/id", "dpl_1"],
      ["/_payload.json", "dpl_1"],
      ["/_hamur/routes/a.json", "dpl_1"],
      ["/_hamur/params/b1/r.json", "dpl_1"],
    ])
  } finally {
    restore()
  }
})

test("without a deployment id no fetch carries the header", async () => {
  const { sent, restore } = sentHeaders()
  try {
    await serverFunctionStub("id", { method: "POST", url: "/_hamur/fn/id" })("x").catch(() => undefined)
    await fetchData("/_payload.json").catch(() => undefined)
    await loadRouteManifest("/_hamur/routes/a.json").catch(() => undefined)
    expect(sent.map(({ header }) => header)).toEqual([null, null, null])
    expect(stringify(deploymentHeaders())).toBe(stringify({}))
  } finally {
    restore()
  }
})

test("the header of an island or component fetch is buildHeaders(), which holds both ids", () => {
  setBuildId("b1")
  setDeploymentId("dpl_1")
  expect(buildHeaders()).toEqual({ "x-hamur-build": "b1", "x-deployment-id": "dpl_1" })
  setDeploymentId(undefined)
  expect(buildHeaders()).toEqual({ "x-hamur-build": "b1" })
})

test("the version file is read with no x-deployment-id", async () => {
  setBuildId("b1")
  setDeploymentId("dpl_1")
  const inits: Array<RequestInit | undefined> = []
  const app = { hooks: createHooks<AppHooks>() } as unknown as AppContext
  createAppUpdate(app).start(
    { buildId: "b1", baseURL: "/", pollInterval: false, reloadOnNavigate: true },
    {
      fetch: async (_url, init) => (inits.push(init), Response.json({ buildId: "b1", time: 1 })),
      now: () => 0,
      setInterval: () => undefined,
      document: { visibilityState: "visible", addEventListener() {} },
    },
  )
  await createAppUpdate(app).check()
  expect(inits.length).toBeGreaterThan(0)
  expect(inits.map((init) => new Headers(init?.headers).has("x-deployment-id"))).toEqual(inits.map(() => false))
})
