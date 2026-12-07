import { afterAll, beforeAll, expect, test } from "bun:test"
import { cspHash } from "hamur/adapter"
import { defineModule } from "hamur/kit"
import { buildFixture, type Fixture } from "../../../tests/utils/app.ts"
import { mappingOf } from "./build-state.ts"
import { executedScripts, executes } from "./scripts.ts"

const QWIK_CORE = /[\\/]node_modules[\\/]@qwik\.dev[\\/]core[\\/]/

let nonced: Fixture
let hashed: Fixture
let buildDir = ""
let clientMeta: Bun.BuildMetafile

const probe = defineModule({
  meta: { name: "qwik-render-probe" },
  setup(_options, hamur) {
    hamur.hooks.hook("build:manifest", (_manifest, client) => {
      buildDir = hamur.options.buildDir
      clientMeta = client.metafile
    })
  },
})

beforeAll(async () => {
  nonced = await buildFixture("qwik-render", { config: { modules: [probe] } })
  hashed = await buildFixture("qwik-render", { config: { server: { csp: { mode: "hash" } } } })
}, 300_000)

afterAll(async () => {
  await nonced?.close()
  await hashed?.close()
})

const page = async (fixture: Fixture, path: string) => {
  const response = await fixture.fetch(path, { headers: { accept: "text/html" } })
  return { response, html: await response.text() }
}

/** The HTML with the render's random instance id and the request's nonce written as fixed words. */
function comparable(html: string): string {
  const instance = /\bq:instance="([^"]+)"/.exec(html)?.[1]
  const nonce = /\bnonce="([^"]+)"/.exec(html)?.[1]
  let text = instance ? html.replaceAll(instance, "INSTANCE") : html
  if (nonce) text = text.replaceAll(nonce, "NONCE")
  return text
}

const container = (html: string) => /<hamur-app\b[^>]*>/.exec(html)?.[0] ?? ""

test("a page with a layout renders into a paused hamur-app container that names the build's base and manifest", async () => {
  const { response, html } = await page(nonced, "/")
  expect(response.status).toBe(200)
  const open = container(html)
  expect(open).toContain('q:container="paused"')
  expect(open).toContain('q:base="/_hamur/"')
  expect(open).toContain(`q:manifest-hash="${mappingOf(buildDir)!.manifestHash}"`)
  expect(html).toContain('data-layout="default"')
  expect(html).toContain("Home page")
  expect(html).toContain("Layout count: ")
  expect(html).toMatch(/<script\b[^>]*type="qwik\/state"/)
  expect(html).toMatch(/<script\b[^>]*type="qwik\/vnode"/)
  expect(comparable(html)).toBe(comparable((await page(nonced, "/")).html))
})

test("each q-e:click names mapped chunks as <chunk>#<symbol>#<captured ids>#<other chunks>", async () => {
  const { html } = await page(nonced, "/")
  const { mapping } = mappingOf(buildDir)!
  const chunks = new Set(Object.values(mapping))
  const values = [...html.matchAll(/\bq-e:click="([^"]+)"/g)].map(([, value]) => value!)
  expect(values.length).toBe(2)
  for (const value of values) {
    const [chunk, symbol, captured, ...others] = value.split("#")
    expect(mapping[symbol!], value).toBe(chunk)
    expect(captured, value).toMatch(/^[\w ]*$/)
    expect(others.length, value).toBeGreaterThan(0)
    for (const other of others) expect(chunks.has(other), value).toBe(true)
  }
})

test("useOnDocument of the root writes q-d:hamur--update and q-d:hamur--navigation and registers both", async () => {
  const { html } = await page(nonced, "/")
  expect(html).toContain("q-d:hamur--update=")
  expect(html).toContain("q-d:hamur--navigation=")
  expect(html).toContain('"d:hamur--update"')
  expect(html).toContain('"d:hamur--navigation"')
})

test("every executed script Qwik wrote carries the request's nonce, qwikloader inline among them", async () => {
  const { response, html } = await page(nonced, "/")
  const nonce = /'nonce-([^']+)'/.exec(response.headers.get("content-security-policy") ?? "")?.[1]
  expect(nonce).toBeDefined()
  const inContainer = html.slice(html.indexOf("<hamur-app"), html.indexOf("</hamur-app>"))
  const executed = [...inContainer.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attrs, text]) => executes(attrs!) && text !== "")
    .map(([, attrs]) => attrs!)
  expect(executed.some((attrs) => attrs.includes('id="qwikloader"'))).toBe(true)
  for (const attrs of executed) expect(attrs).toContain(`nonce="${nonce}"`)
})

test("a hash document lists the hash of each executed inline script of the container", async () => {
  const { response, html } = await page(hashed, "/")
  const policy = response.headers.get("content-security-policy") ?? ""
  const inContainer = html.slice(html.indexOf("<hamur-app"), html.indexOf("</hamur-app>") + "</hamur-app>".length)
  const texts = executedScripts(inContainer)
  expect(texts.length).toBeGreaterThan(1)
  for (const text of texts) expect(policy).toContain(await cspHash(text))
})

test("Pending streams out of order: the fallback first, the value in a template q:r", async () => {
  const { html } = await page(nonced, "/pending")
  expect(html.indexOf("Loading the value")).toBeGreaterThan(-1)
  expect(html).toMatch(/<template\b[^>]*\sq:r="/)
  expect(html.indexOf("Value: 42")).toBeGreaterThan(html.indexOf("Loading the value"))
})

test("Catch keeps the level in q:cc and writes its fallback in q:cf with the qErr swap", async () => {
  const { html } = await page(nonced, "/caught")
  expect(html).toMatch(/\sq:cc="\d+"/)
  expect(html).toMatch(/\sq:cf="\d+"/)
  expect(html).toMatch(/<script\b[^>]*>qErr\(\d+\)<\/script>/)
})

test("a script-free page has no <script>; its q-e: attributes stay, and a Catch that caught nothing passes", async () => {
  const { response, html } = await page(nonced, "/static")
  expect(response.status).toBe(200)
  expect(html).not.toContain("<script")
  expect(html).toContain("Static page")
  expect(html).toContain("The level inside Catch")
  expect(html).toContain("q-e:click=")
})

test("a script-free page whose own Catch caught is refused with the core's error page", async () => {
  const { response, html } = await page(nonced, "/refused")
  expect(response.status).toBe(500)
  expect(html).not.toContain("Refused page")
  expect(html).not.toMatch(/\sq:cf="/)
})

test("the client entry's static imports hold no input of @qwik.dev/core", () => {
  const entries = Object.entries(clientMeta.outputs).filter(([, output]) =>
    output.entryPoint?.endsWith("#hamur/client-entry"),
  )
  expect(entries.length).toBe(1)
  for (const [key] of entries) {
    const seen = new Set<string>()
    const walk = (path: string) => {
      if (seen.has(path)) return
      seen.add(path)
      const output = clientMeta.outputs[path]
      if (!output) return
      for (const imported of output.imports)
        if (imported.kind === "import-statement") walk(`./${imported.path.replace(/^\.\//, "")}`)
    }
    walk(key)
    const inputs = [...seen].flatMap((path) => Object.keys(clientMeta.outputs[path]?.inputs ?? {}))
    expect(inputs.length, key).toBeGreaterThan(0)
    expect(
      inputs.filter((input) => QWIK_CORE.test(input)),
      key,
    ).toEqual([])
  }
})
