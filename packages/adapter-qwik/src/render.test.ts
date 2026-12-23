import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { cspHash } from "hamur/adapter"
import { defineModule, diagnostic } from "hamur/kit"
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
  nonced = await buildFixture("qwik-render", { config: { use: [probe()] } })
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

const SCRIPTS = /<script\b([^>]*)>([\s\S]*?)<\/script>/g
const nonceOf = (response: Response) =>
  /'nonce-([^']+)'/.exec(response.headers.get("content-security-policy") ?? "")?.[1]

test("every executed script of the document carries the request's nonce, the qwikloader among them in the head", async () => {
  const { response, html } = await page(nonced, "/")
  const nonce = nonceOf(response)
  expect(nonce).toBeDefined()
  const executed = [...html.matchAll(SCRIPTS)]
    .filter(([, attrs, text]) => executes(attrs!) && text !== "")
    .map(([, attrs]) => attrs!)
  const loaders = executed.filter((attrs) => attrs.includes('id="qwikloader"'))
  expect(loaders.length).toBe(1)
  expect(loaders[0]).toContain("async")
  expect(loaders[0]).toContain('type="module"')
  for (const attrs of executed) expect(attrs).toContain(`nonce="${nonce}"`)
  const inContainer = html.slice(html.indexOf("<hamur-app"), html.indexOf("</hamur-app>"))
  expect(inContainer).not.toContain('id="qwikloader"')
})

test("a long streamed page has the qwikloader once in the head, before the container, and none in its content", async () => {
  const { response, html } = await page(nonced, "/long")
  expect(response.status).toBe(200)
  expect(html.length).toBeGreaterThan(40_000)
  expect(html.match(/id="qwikloader"/g)?.length).toBe(1)
  const loader = html.indexOf('id="qwikloader"')
  expect(loader).toBeGreaterThan(-1)
  expect(loader).toBeLessThan(html.indexOf("</head>"))
  expect(loader).toBeLessThan(html.indexOf("<hamur-app"))
  expect(html.slice(html.indexOf("<hamur-app"))).not.toContain("readystatechange")
  expect(html).toContain("Section 300")
})

test("a hash document lists the hash of each executed inline script of the container", async () => {
  const { response, html } = await page(hashed, "/")
  const policy = response.headers.get("content-security-policy") ?? ""
  const inContainer = html.slice(html.indexOf("<hamur-app"), html.indexOf("</hamur-app>") + "</hamur-app>".length)
  const texts = executedScripts(inContainer)
  expect(texts.length).toBeGreaterThan(1)
  for (const text of texts) expect(policy).toContain(await cspHash(text))
  const loader = executedScripts(html.slice(0, html.indexOf("<hamur-app"))).find((text) =>
    text.includes("readystatechange"),
  )
  expect(loader).toBeDefined()
  expect(policy).toContain(await cspHash(loader!))
})

test("the core's early chunk importer is in the head, before the container, with the request's nonce or listed by its hash", async () => {
  const script = /<script\b([^>]*)>(\(function earlyImport\b[\s\S]*?)<\/script>/
  const { response, html } = await page(nonced, "/")
  const nonce = /'nonce-([^']+)'/.exec(response.headers.get("content-security-policy") ?? "")?.[1]
  const found = script.exec(html)
  expect(found?.[1]).toBe(` nonce="${nonce}"`)
  expect(found!.index).toBeLessThan(html.indexOf("</head>"))
  expect(found![2]).toContain('"__hamur_import"')
  expect(found![2]).toContain('"#hamur-chunk/"')
  expect(found![2]).toContain('"__hamur_payload"')
  const globals = globalThis as Record<string, unknown>
  delete globals.__hamur_import
  new Function(found![2]!)()
  expect(typeof globals.__hamur_import).toBe("function")
  delete globals.__hamur_import
  const hashedPage = await page(hashed, "/")
  const text = script.exec(hashedPage.html)?.[2]
  expect(text).toBeDefined()
  expect(hashedPage.response.headers.get("content-security-policy") ?? "").toContain(await cspHash(text!))
})

test("every document holds a head style that makes hamur-app no box, with the request's nonce or none in hash mode", async () => {
  const rule = "hamur-app{display:contents}</style>"
  const escape = (text: string) => text.replace(/[{}]/g, "\\$&")
  for (const path of ["/", "/static", "/crash", "/missing"]) {
    const { html } = await page(nonced, path)
    expect(html, path).toMatch(new RegExp(`<style nonce="[^"]+" data-hamur-head="s">${escape(rule)}`))
    expect(container(html), path).not.toContain("style=")
  }
  expect((await page(hashed, "/")).html).toContain(`<style data-hamur-head="s">${rule}`)
})

test("a script-free page defines no chunk importer", async () => {
  expect((await page(nonced, "/static")).html).not.toContain("__hamur_import")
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
  expect(html).not.toContain("qwikloader")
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

const clearButton = (html: string, id: string) =>
  new RegExp(`<button\\b(?=[^>]*\\sid="${id}")(?=[^>]*\\sq-e:click="[^"]+")[^>]*>`).test(html)

test("the error page, the not-found page and a route boundary render as the app's own, each with a clearError that resumes", async () => {
  const missing = await page(nonced, "/missing")
  expect(missing.response.status).toBe(404)
  expect(missing.html).toContain("Not-found page 404")
  expect(clearButton(missing.html, "not-found-clear")).toBe(true)
  expect(container(missing.html)).toContain('q:container="paused"')

  const crash = await page(nonced, "/crash")
  expect(crash.response.status).toBe(500)
  expect(crash.html).toContain("App error page 500")
  expect(clearButton(crash.html, "app-clear")).toBe(true)

  const broken = await page(nonced, "/broken")
  expect(broken.response.status).toBe(500)
  expect(broken.html).toContain("Broken boundary 500")
  expect(broken.html).toContain('data-layout="default"')
  expect(broken.html).not.toContain("App error page")
  expect(clearButton(broken.html, "boundary-clear")).toBe(true)
})

/** Everything the core wrote to its log while `run` ran. */
async function logged(run: () => Promise<void>): Promise<string> {
  const lines: string[] = []
  const spies = [
    spyOn(console, "error").mockImplementation((...args: unknown[]) => void lines.push(args.map(String).join(" "))),
    spyOn(process.stdout, "write").mockImplementation((chunk: unknown) => (lines.push(String(chunk)), true)),
    spyOn(process.stderr, "write").mockImplementation((chunk: unknown) => (lines.push(String(chunk)), true)),
  ]
  try {
    await run()
  } finally {
    for (const spy of spies) spy.mockRestore()
  }
  return lines.join("\n")
}

test("a page whose data holds a value Qwik cannot serialize answers with the error page and logs the page and the value", async () => {
  let result: Awaited<ReturnType<typeof page>> | undefined
  const log = await logged(async () => void (result = await page(nonced, "/money")))
  expect(result!.response.status).toBe(500)
  expect(result!.html).toContain("App error page 500")
  expect(result!.html).not.toContain("Money page")
  expect(log).toContain("the data of /money holds an instance of Money at reads.money.money.price")
})

test("a component rendered alone passes with a Catch that caught nothing, and is refused when its Catch caught", async () => {
  const idle = await nonced.json<{ html?: string; error?: string }>("/api/component")
  expect(idle.error).toBeUndefined()
  expect(idle.html).toContain("The level inside Catch")
  expect(idle.html).not.toContain("<script")
  const caught = await nonced.json<{ html?: string; error?: string }>("/api/component?throws=1")
  expect(caught.html).toBeUndefined()
  expect(caught.error).toBe(
    diagnostic(
      {
        code: "HAMUR_E4711",
        message:
          "Qwik's Catch or Pending in a component rendered alone needs its inline script, which such output does not send; use ErrorBoundary or Await of @hamur/adapter-qwik",
      },
      {},
    ),
  )
})

test("a component rendered alone has no app: a hook is HAMUR_E4707, a Link to a named route HAMUR_E4708", async () => {
  const route = await nonced.json<{ html?: string; error?: string }>("/api/component?alone=route")
  expect(route.error).toBe(
    diagnostic({ code: "HAMUR_E4707", message: "useRoute() must be called inside a Hamur app" }, {}),
  )
  const link = await nonced.json<{ html?: string; error?: string }>("/api/component?alone=link")
  expect(link.error).toBe(
    diagnostic(
      {
        code: "HAMUR_E4708",
        message: '@hamur/adapter-qwik: the route "about" cannot be linked to where the app has no route table',
      },
      {},
    ),
  )
})

test("a Link in a component rendered alone takes the href its context gives for a path", async () => {
  const { html } = await nonced.json<{ html?: string }>("/api/component?alone=path")
  expect(html).toContain('href="/shown/about"')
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
