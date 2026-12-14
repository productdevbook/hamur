import { afterAll, beforeAll, expect, test } from "bun:test"
import { parse } from "../../../packages/hamur/src/shared/serialize.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("spa-react")
})

afterAll(() => fixture.close())

const root = (html: string) => html.match(/<div id="__hamur">([\s\S]*?)<\/div>/)?.[1]
const payload = (html: string) =>
  JSON.parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!)

test("ssr: false in the config answers every page with the shell: head, empty root, config-only payload, client entry", async () => {
  const response = await fixture.fetch("/")
  expect(response.status).toBe(200)
  const html = await response.text()
  expect(root(html)).toBe("")
  expect(html).toContain("<title>SPA app</title>")
  expect(payload(html)).toEqual({
    route: "index",
    data: {},
    state: {},
    config: { public: { api: "/api" } },
    serverRendered: false,
    buildId: expect.stringMatching(/^[0-9a-f]{16}$/),
    chunks: expect.any(Object),
  })
  expect(html).not.toContain("LOADER_RAN")
  expect(html).not.toContain("SPA_SECRET")
  const manifest = await Bun.file(`${fixture.root}/.output/server/manifest.json`).json()
  expect(html).toContain(`<script type="module" src="${manifest.entry}" fetchpriority="low"></script>`)
  for (const js of manifest.routes.index.js)
    expect(html).toContain(`<link rel="modulepreload" href="${js}" fetchpriority="low">`)
})

test("the shell holds the loading template in #__hamur_loader after the root", async () => {
  const html = await (await fixture.fetch("/")).text()
  expect(html).toContain(
    '<div id="__hamur"></div><div id="__hamur_loader"><p class="loading">Loading the app</p>\n</div><script type="application/json" id="__hamur_payload">',
  )
})

test("the shell's client gets the loader data from the page's handler", async () => {
  const id = new Bun.CryptoHasher("sha256").update("#server#loadIndex").digest("hex").slice(0, 16)
  const response = await fixture.fetch(`/_hamur/fn/${id}`)
  expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([200, "value"])
  expect(parse(await response.text())).toEqual({ value: { loaded: "LOADER_RAN" } })
})
