import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, rename, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("layers-react")
})

afterAll(() => fixture.close())

const payload = (html: string) =>
  JSON.parse(html.match(/<script type="application\/json" id="__hamur_payload">([\s\S]*?)<\/script>/)![1]!)

test("a page of the base layer renders inside the base layer's default layout", async () => {
  expect(await fixture.html("/")).toContain('<div class="base-layout"><h1>home from the base layer</h1></div>')
})

test("the app's page overrides the layer's page with the same path", async () => {
  const html = await fixture.html("/about")
  expect(html).toContain("<h1>about from the app</h1>")
  expect(html).not.toContain("from the base layer")
})

test("the layer's server routes answer", async () => {
  expect(await fixture.json("/api/layer")).toEqual({ from: "base" })
})

test("config merges with the app over the layer, and layer modules run first", async () => {
  const { config } = payload(await fixture.html("/"))
  expect(config.public).toEqual({
    owner: "app",
    layerMark: "BASE_LAYER_CONFIG",
    theme: "from-base",
    site: "app",
    layerOnly: "app-key",
    order: ["base", "app"],
  })
  expect(config).not.toHaveProperty("app")
})

test("a layer's public/ file is served and the app's file of one path wins", async () => {
  expect(await (await fixture.fetch("/layer-logo.svg")).text()).toContain("layer only logo")
  expect(await (await fixture.fetch("/logo.svg")).text()).toContain("logo from the app")
  expect(await Bun.file(join(fixture.root, ".output/public/layer-logo.svg")).text()).toContain("layer only logo")
  expect(await Bun.file(join(fixture.root, ".output/public/logo.svg")).text()).toContain("logo from the app")
})

test("a layer's public/ file is in the client path list", async () => {
  expect(await clientText()).toContain("/layer-logo.svg")
})

test("a layer's door lists a plugin that sets a header", async () => {
  expect((await fixture.fetch("/about")).headers.get("x-layer")).toBe("stamp")
})

test("a layer's app/error.tsx renders /missing when the app has none", async () => {
  expect(await fixture.html("/missing")).toContain('<h1 id="layer-error">error 404 from the base layer</h1>')
})

test("a layer's public/manifest.webmanifest and app.manifest both define the manifest", async () => {
  const clash = await buildFixture("layers-react", {
    config: { app: { manifest: { name: "layers" } } },
    prepare: async (root) => {
      await writeFile(join(root, "layers/base/public/manifest.webmanifest"), "{}\n")
    },
  }).then(
    async (built) => {
      await built.close()
      return undefined
    },
    (error: unknown) => error,
  )
  expect(String(clash)).toContain("HAMUR_E1380 public/manifest.webmanifest and app.manifest both define the manifest")
})

test("a layer's public/ file at a path addPublicAssets also gives is a collision", async () => {
  const clash = await buildFixture("layers-react", {
    prepare: async (root) => {
      const extra = join(root, "extra")
      await mkdir(extra, { recursive: true })
      await writeFile(join(extra, "layer-logo.svg"), "<svg/>\n")
      await writeFile(
        join(root, "modules/assets.ts"),
        'import { addPublicAssets, defineModule } from "hamur/kit";\n\nexport default defineModule({ meta: { name: "assets" }, setup() {\n  addPublicAssets({ dir: "extra" });\n} });\n',
      )
      await writeFile(
        join(root, "hamur.config.ts"),
        `import assets from "./modules/assets.ts";\n${(await Bun.file(join(root, "hamur.config.ts")).text()).replace("order(),", "order(), assets(),")}`,
      )
    },
  }).then(
    async (built) => {
      await built.close()
      return undefined
    },
    (error: unknown) => error,
  )
  expect(String(clash)).toContain("public file /layer-logo.svg comes from")
  expect(String(clash)).toContain("(addPublicAssets")
})

test("the app reaches a layer's file through its own imports, and #app/ inside the layer package is the layer's own", async () => {
  expect(await fixture.html("/imports")).toContain('<p id="imports">x from the base layer / y from the app</p>')
  expect(await fixture.html("/team")).toContain('<h1 id="team">y from the base layer</h1>')
})

test("client code importing a layer's server/ file is refused", async () => {
  const leak = await buildFixture("layers-react", {
    prepare: async (root) => {
      await mkdir(join(root, "layers/base/server/utils"), { recursive: true })
      await writeFile(join(root, "layers/base/server/utils/secret.ts"), 'export const secret = "S";\n')
      await writeFile(
        join(root, "app/pages/leak.tsx"),
        'import { secret } from "../../layers/base/server/utils/secret.ts";\n\nexport default function Leak() {\n  return <p>{secret}</p>;\n}\n',
      )
    },
  }).then(
    async (built) => {
      await built.close()
      return undefined
    },
    (error: unknown) => error,
  )
  expect(String(leak)).toContain("is server-only (server/) and cannot be imported from client code")
})

const functionId = (rootRelative: string) =>
  new Bun.CryptoHasher("sha256").update(rootRelative).digest("hex").slice(0, 16)

async function clientText(): Promise<string> {
  const parts: string[] = []
  for await (const file of new Bun.Glob("**/*.js").scan({ cwd: join(fixture.root, ".output/public") }))
    parts.push(await Bun.file(join(fixture.root, ".output/public", file)).text())
  return parts.join("\n")
}

test("the app's page imports a layer's handler and a module's handler through #server; both answer at their ids and neither body reaches the client", async () => {
  const data = functionId("#server/base#getData")
  const ping = functionId("#server/fns#ping")
  const client = await clientText()
  expect(client).toContain(`/_hamur/fn/${data}`)
  expect(client).toContain(`/_hamur/fn/${ping}`)
  expect(client).not.toContain("LAYER_FUNCTION_HANDLER")
  expect(client).not.toContain("MODULE_FUNCTION_HANDLER")
  const call = (id: string, input: unknown) =>
    fixture.fetch(`/_hamur/fn/${id}`, {
      method: "POST",
      body: JSON.stringify(input),
      headers: { "content-type": "application/json" },
    })
  const fromLayer = await call(data, "app")
  expect([fromLayer.status, fromLayer.headers.get("x-hamur-fn")]).toEqual([200, "value"])
  expect(await fromLayer.json()).toEqual({ value: { from: "base layer", name: "app", mark: "LAYER_FUNCTION_HANDLER" } })
  expect(await (await call(ping, null)).json()).toEqual({ value: { from: "module", mark: "MODULE_FUNCTION_HANDLER" } })
  expect(await fixture.html("/data")).toContain(`<output id="result">idle</output>`)
})

const doorId = (text: string) => functionId(text)
const doorText = (html: string) => html.match(/<p id="door">(.*?)<\/p>/)?.[1]?.replaceAll("&#x27;", "'")

test("no definition runs before its first call; an app page then calls its door in process, a layer's handler included", async () => {
  await fixture.html("/about")
  expect((globalThis as { __hamurDoorRan?: boolean }).__hamurDoorRan).toBeUndefined()
  expect(doorText(await fixture.html("/door"))).toBe(
    "local from the app / post from the layer / post from the layer / same from the app / ping from the module",
  )
  expect((globalThis as { __hamurDoorRan?: boolean }).__hamurDoorRan).toBe(true)
})

test("a layer's page reads its own door with no line in the app, and the app's export of one name does not replace the layer's", async () => {
  expect(doorText(await fixture.html("/base-door"))).toBe("post from the layer / only the layer / same from the layer")
})

test("a module's page reads the module's door", async () => {
  expect(doorText(await fixture.html("/module-door"))).toBe("ping from the module")
})

test("the handlers answer at their ids, a re-export has one endpoint, and an unexported definition has none and no client text", async () => {
  const client = await clientText()
  for (const [text, value] of [
    ["#server#getLocal", "local from the app"],
    ["#server/base#getPost", "post from the layer"],
    ["#server/base#same", "same from the layer"],
    ["#server/door#doorPing", "ping from the module"],
  ] as const) {
    const id = doorId(text)
    expect(client, text).toContain(id)
    const answer = await fixture.fetch(`/_hamur/fn/${id}`)
    expect(answer.status, text).toBe(200)
    expect(await answer.text()).toContain(value)
  }
  expect(client).not.toContain(doorId("#server#getPost"))
  expect(client).not.toContain(doorId("#server#getBasePost"))
  expect((await fixture.fetch(`/_hamur/fn/${doorId("#server#notExported")}`)).status).toBe(404)
  expect(client).not.toContain("NOT_EXPORTED_DEFINITION")
  expect(client).not.toContain("notExported")
})

test("during SSR the lazy reference carries the url a form posts to", async () => {
  expect(await fixture.html("/door")).toContain(`action="/_hamur/fn/${doorId("#server#getLocal")}"`)
})

test("on cloudflare the one bundle wraps a definition in __esm, so it does not run at start", async () => {
  const worker = await buildFixture("layers-react", { preset: "cloudflare" })
  try {
    const bundle = await Bun.file(join(worker.root, ".output/server/index.mjs")).text()
    const marker = bundle.indexOf("__hamurDoorRan")
    expect(marker).toBeGreaterThan(-1)
    expect(bundle.slice(0, marker).lastIndexOf("__esm(")).toBeGreaterThan(-1)
    expect(bundle.slice(bundle.slice(0, marker).lastIndexOf("__esm("), marker)).toMatch(/^__esm\(\(\)\s*=>\s*\{/)
  } finally {
    await worker.close()
  }
}, 60_000)

test("a layer installed from git as a dependency loads its pages, door and config like a local layer", async () => {
  const installed = await buildFixture("layers-react", {
    prepare: async (root) => {
      const layer = join(root, "node_modules/@acme/base")
      await mkdir(join(root, "node_modules/@acme"), { recursive: true })
      await rename(join(root, "layers/base"), layer)
      await writeFile(
        join(layer, "package.json"),
        '{ "name": "@acme/base", "version": "2.0.0", "type": "module", "imports": { "#app/*": "./app/*" } }\n',
      )
      await writeFile(
        join(root, "package.json"),
        '{ "name": "layers-react", "private": true, "imports": { "#app/*": "./app/*" }, "devDependencies": { "@acme/base": "github:acme/base#v2" } }\n',
      )
      const page = join(root, "app/pages/imports.tsx")
      await writeFile(page, (await Bun.file(page).text()).replace('"#base/utils/x.ts"', '"@acme/base/app/utils/x.ts"'))
      const config = join(root, "hamur.config.ts")
      await writeFile(
        config,
        (await Bun.file(config).text()).replace('"./layers/base/hamur.config.ts"', '"@acme/base/hamur.config.ts"'),
      )
    },
  })
  try {
    expect(await installed.html("/")).toContain('<div class="base-layout"><h1>home from the base layer</h1></div>')
    expect(await installed.json("/api/layer")).toEqual({ from: "base" })
    expect((await installed.fetch("/about")).headers.get("x-layer")).toBe("stamp")
    expect(doorText(await installed.html("/base-door"))).toBe(
      "post from the layer / only the layer / same from the layer",
    )
    expect(doorText(await installed.html("/door"))).toContain("post from the layer")
    expect(await installed.html("/imports")).toContain('<p id="imports">x from the base layer / y from the app</p>')
    expect(await installed.html("/team")).toContain('<h1 id="team">y from the base layer</h1>')
    expect(payload(await installed.html("/")).config.public).toMatchObject({
      layerMark: "BASE_LAYER_CONFIG",
      theme: "from-base",
      order: ["base", "app"],
    })
  } finally {
    await installed.close()
  }
}, 60_000)
