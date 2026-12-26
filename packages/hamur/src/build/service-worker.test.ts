import { afterEach, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { vercelSource } from "../presets/vercel-output.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { createPrecacheScope } from "../../../../tests/utils/precache-scope.ts"
import {
  checkServiceWorkerImport,
  REGISTER_SW,
  registersServiceWorker,
  registrationEntries,
  unregistersServiceWorker,
  unregisterWorker,
} from "./service-worker.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const SW = `import { reply } from "./sw/reply";\nself.addEventListener("fetch", () => reply("sw-marker"));\n`
const REPLY = `export const reply = (text: string) => text;\n`
const IMPORTS = JSON.stringify({
  name: "fixture",
  type: "module",
  imports: { "#app/*": "./app/*", "#shared/*": "./shared/*" },
})

async function app(
  files: Record<string, string>,
  config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
): Promise<FakeApp> {
  const created = await createApp({ "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ...files }, config)
  apps.push(created)
  return created
}

describe("the import guard", () => {
  const refusal = (importer: string, specifier: string) =>
    `HAMUR_E1384 app/sw.ts may import only #hamur/service-worker, files in app/sw/ and shared/, and packages other than hamur and its adapters; ${importer} imports "${specifier}"`

  test("refuses hamur, an adapter, another #hamur module, #server, a file of app/ outside sw/ and a file of server/ with the exact message", async () => {
    const { root } = await app({ "package.json": IMPORTS, "app/sw.ts": SW, "app/sw/reply.ts": REPLY })
    const hamur = await createContext({ rootDir: root })
    const importer = join(root, "app/sw/cache.ts")
    for (const specifier of [
      "hamur",
      "hamur/app",
      "@hamur/adapter-react",
      "#hamur/routes",
      "#server",
      "#server/db",
      "#app/utils/format",
      "../pages/index",
      "../../server/db",
    ]) {
      expect(() => checkServiceWorkerImport(hamur, specifier, importer)).toThrow(refusal("app/sw/cache.ts", specifier))
    }
  })

  test("lets through #hamur/service-worker, files of app/sw/, shared/ and #shared/*, and packages", async () => {
    const { root } = await app({ "package.json": IMPORTS, "app/sw.ts": SW, "app/sw/reply.ts": REPLY })
    const hamur = await createContext({ rootDir: root })
    const importer = join(root, "app/sw/cache.ts")
    for (const specifier of [
      "#hamur/service-worker",
      "./strategies",
      "../sw/reply",
      "../../shared/format",
      "#shared/format",
      "workbox-strategies",
      "@scope/package",
      "hamurish",
    ]) {
      expect(() => checkServiceWorkerImport(hamur, specifier, importer)).not.toThrow()
    }
  })
})

describe("the worker build", () => {
  test("hamur build bundles app/sw.ts with its app/sw/ helper into .output/public/sw.js as one classic script", async () => {
    const { root } = await app({ "app/sw.ts": SW, "app/sw/reply.ts": REPLY })
    await build(await createContext({ rootDir: root }))
    const text = await readFile(join(root, ".output/public/sw.js"), "utf8")
    expect(text).toContain("sw-marker")
    expect(text).not.toMatch(/^\s*(?:import|export)\s/m)
    expect((await readdir(join(root, ".output/public/_hamur"))).some((file) => file.startsWith("sw"))).toBe(false)
  }, 60_000)

  test("an import of an app file outside app/sw/ fails the build with the guard's message", async () => {
    const { root } = await app({
      "package.json": IMPORTS,
      "app/sw.ts": `import "./sw/cache";\n`,
      "app/sw/cache.ts": `import { format } from "#app/utils/format.ts";\nformat();\n`,
      "app/utils/format.ts": `export const format = () => "";\n`,
    })
    await expect(build(await createContext({ rootDir: root }))).rejects.toThrow(
      `HAMUR_E1384 app/sw.ts may import only #hamur/service-worker, files in app/sw/ and shared/, and packages other than hamur and its adapters; app/sw/cache.ts imports "#app/utils/format.ts"`,
    )
  }, 60_000)

  test("import() fails the build, since a service worker cannot load code with it", async () => {
    const { root } = await app({
      "app/sw.ts": `import "./sw/cache";\n`,
      "app/sw/cache.ts": `export const load = () => import("./strategies");\n`,
      "app/sw/strategies.ts": `export default 1;\n`,
    })
    await expect(build(await createContext({ rootDir: root }))).rejects.toThrow(
      `app/sw.ts: HAMUR_E1385 a service worker cannot load code with import(); app/sw/cache.ts imports "./strategies" dynamically`,
    )
  }, 60_000)

  test("CSS in the worker's graph fails the build", async () => {
    const { root } = await app({ "app/sw.ts": `import "./sw/x.css";\n`, "app/sw/x.css": `body { color: red; }\n` })
    await expect(build(await createContext({ rootDir: root }))).rejects.toThrow(
      "HAMUR_E1453 app/sw.ts imports app/sw/x.css; a service worker has no document to style",
    )
  }, 60_000)

  test("public/sw.js beside app/sw.ts fails the build, and without app/sw.ts it is an ordinary public file", async () => {
    const { root } = await app({ "app/sw.ts": SW, "app/sw/reply.ts": REPLY, "public/sw.js": "// own\n" })
    await expect(build(await createContext({ rootDir: root }))).rejects.toThrow(
      "HAMUR_E1383 public/sw.js and app/sw.ts both define the service worker; keep one",
    )
    const plain = await app({ "public/sw.js": "// own\n" })
    await build(await createContext({ rootDir: plain.root }))
    expect(await readFile(join(plain.root, ".output/public/sw.js"), "utf8")).toBe("// own\n")
  }, 60_000)
})

describe("the headers", () => {
  test("every preset's route rule table has sw.js revalidating, and the app's own rule for the key wins", async () => {
    const { root } = await app({ "app/sw.ts": SW, "app/sw/reply.ts": REPLY })
    expect((await createContext({ rootDir: root })).routeRules["/sw.js"]).toEqual({
      headers: { "cache-control": "no-cache" },
    })
    const own = await app(
      { "app/sw.ts": SW, "app/sw/reply.ts": REPLY },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", routeRules: { "/sw.js": { headers: { "cache-control": "max-age=60", "x-own": "1" } } } }));`,
    )
    expect((await createContext({ rootDir: own.root })).routeRules["/sw.js"]).toEqual({
      headers: { "cache-control": "max-age=60", "x-own": "1" },
    })
    const none = await app({})
    expect((await createContext({ rootDir: none.root })).routeRules["/sw.js"]).toBeUndefined()
  })

  test("netlify writes sw.js and its no-cache row in _headers, and vercel in config.json, without Service-Worker-Allowed", async () => {
    const netlify = await app(
      { "app/sw.ts": SW, "app/sw/reply.ts": REPLY },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "netlify" }));`,
    )
    await build(await createContext({ rootDir: netlify.root }))
    expect(await readFile(join(netlify.root, "dist/sw.js"), "utf8")).toContain("sw-marker")
    const headers = await readFile(join(netlify.root, "dist/_headers"), "utf8")
    expect(headers).toContain("/sw.js\n  cache-control: no-cache\n")
    expect(headers.toLowerCase()).not.toContain("service-worker-allowed")
    const vercel = await app(
      { "app/sw.ts": SW, "app/sw/reply.ts": REPLY },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "vercel" }));`,
    )
    await build(await createContext({ rootDir: vercel.root }))
    expect(await readFile(join(vercel.root, ".vercel/output/static/sw.js"), "utf8")).toContain("sw-marker")
    const config = (await Bun.file(join(vercel.root, ".vercel/output/config.json")).json()) as {
      routes: Array<{ src?: string; headers?: Record<string, string> }>
    }
    expect(
      config.routes.some(
        (route) => route.src === vercelSource("/sw.js") && route.headers?.["cache-control"] === "no-cache",
      ),
    ).toBe(true)
  }, 120_000)

  test("under app.baseURL the worker is served at <base>sw.js on each preset, with its no-cache row for that URL", async () => {
    const files = { "app/sw.ts": SW, "app/sw/reply.ts": REPLY }
    const config = (preset: string) =>
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, app: { baseURL: "/base/" } }));`
    const netlify = await app(files, config("netlify"))
    await build(await createContext({ rootDir: netlify.root }))
    expect(await readFile(join(netlify.root, "dist/base/sw.js"), "utf8")).toContain("sw-marker")
    expect(await Bun.file(join(netlify.root, "dist/sw.js")).exists()).toBe(false)
    expect(await readFile(join(netlify.root, "dist/_headers"), "utf8")).toContain(
      "/base/sw.js\n  cache-control: no-cache\n",
    )
    const vercel = await app(files, config("vercel"))
    await build(await createContext({ rootDir: vercel.root }))
    expect(await readFile(join(vercel.root, ".vercel/output/static/base/sw.js"), "utf8")).toContain("sw-marker")
    const routes = (await Bun.file(join(vercel.root, ".vercel/output/config.json")).json()) as {
      routes: Array<{ src?: string; headers?: Record<string, string> }>
    }
    expect(
      routes.routes.some(
        (route) => route.src === vercelSource("/base/sw.js") && route.headers?.["cache-control"] === "no-cache",
      ),
    ).toBe(true)
    const cloudflare = await app(files, config("cloudflare"))
    await build(await createContext({ rootDir: cloudflare.root }))
    expect(await readFile(join(cloudflare.root, ".output/public/base/sw.js"), "utf8")).toContain("sw-marker")
    expect(await readFile(join(cloudflare.root, ".output/public/_headers"), "utf8")).toContain(
      "/base/sw.js\n  cache-control: no-cache\n",
    )
  }, 120_000)
})

describe("registration and dev", () => {
  test("the worker registers unless serviceWorker.register is false, and in dev only with serviceWorker.dev", async () => {
    const files = { "app/sw.ts": SW, "app/sw/reply.ts": REPLY }
    const on = await app(files)
    expect(registersServiceWorker(await createContext({ rootDir: on.root }))).toBe(true)
    const off = await app(
      files,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", serviceWorker: { register: false } }));`,
    )
    expect(registersServiceWorker(await createContext({ rootDir: off.root }))).toBe(false)
    expect(registersServiceWorker(await createContext({ rootDir: on.root, dev: true }))).toBe(false)
    const dev = await app(
      files,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", serviceWorker: { dev: true } }));`,
    )
    expect(registersServiceWorker(await createContext({ rootDir: dev.root, dev: true }))).toBe(true)
    const none = await app({})
    expect(registersServiceWorker(await createContext({ rootDir: none.root }))).toBe(false)
  })

  test("the registration script is an entry exactly when the worker registers or unregisters", async () => {
    const files = { "app/sw.ts": SW, "app/sw/reply.ts": REPLY }
    const entries = async (given: Record<string, string>, config?: string, dev = false) =>
      registrationEntries(await createContext({ rootDir: (await app(given, config)).root, dev }))
    const config = (serviceWorker: string, extra = "") =>
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", serviceWorker: ${serviceWorker}${extra} }));`
    expect(await entries(files)).toEqual([{ key: "register-sw", file: REGISTER_SW }])
    expect(await entries(files, config("{ register: false }"))).toEqual([])
    expect(await entries({})).toEqual([])
    expect(await entries(files, undefined, true)).toEqual([])
    expect(await entries(files, config("{ dev: true }"), true)).toHaveLength(1)
    expect(await entries({}, config('{ generate: "precache" }'))).toHaveLength(1)
    expect(await entries({}, config('{ generate: "unregister" }'))).toHaveLength(1)
    expect(await entries({}, config('{ generate: "unregister" }'), true)).toEqual([])
    expect(await entries({}, config('{ generate: "unregister", dev: true }'), true)).toHaveLength(1)
    expect(await entries(files, config("{}", ", app: { scripts: false }"))).toEqual([])
  })

  test("a build with a worker writes the registration script, lists it in the manifest and leaves the client entry without a registration", async () => {
    const { root } = await app({ "app/sw.ts": SW, "app/sw/reply.ts": REPLY })
    const hamur = await createContext({ rootDir: root })
    await build(hamur)
    const script = hamur.manifest.registerSW!
    expect(script).toMatch(/^\/_hamur\/.+\.js$/)
    expect(await Bun.file(join(root, ".output/public", script)).text()).toContain("sw.js")
    expect(await Bun.file(join(root, ".output/public", hamur.manifest.entry)).text()).not.toContain(
      "serviceWorker.register",
    )
    const bare = await app({})
    const without = await createContext({ rootDir: bare.root })
    await build(without)
    expect(without.manifest.registerSW).toBeUndefined()
  }, 60_000)

  test("app.scripts false with a worker fails the build unless serviceWorker.register is false", async () => {
    const files = { "app/sw.ts": SW, "app/sw/reply.ts": REPLY }
    const scripts = (extra = "") =>
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { scripts: false }${extra} }));`
    const refusal = (worker: string) =>
      `${worker} is built but never registered: app.scripts is false, so no page runs a script; set serviceWorker.register: false and register it yourself, or remove ${worker}`
    const sw = await app(files, scripts())
    await expect(build(await createContext({ rootDir: sw.root }))).rejects.toThrow(refusal("app/sw.ts"))
    const generated = await app({}, scripts(`, serviceWorker: { generate: "precache" }`))
    await expect(build(await createContext({ rootDir: generated.root }))).rejects.toThrow(
      refusal("serviceWorker.generate"),
    )
    const own = await app(files, scripts(`, serviceWorker: { register: false }`))
    await build(await createContext({ rootDir: own.root }))
    expect(await readFile(join(own.root, ".output/public/sw.js"), "utf8")).toContain("sw-marker")
  }, 120_000)

  test("the unregistering worker skips waiting, deletes the caches of its app and unregisters", async () => {
    const own = await app(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", app: { baseURL: "/shop/" }, serviceWorker: { generate: "unregister" } }));`,
    )
    const scope = createPrecacheScope()
    let unregistered = false
    Object.assign(scope.scope.registration, { unregister: async () => void (unregistered = true) })
    for (const [name, file] of [
      ["hamur:/shop/:a", "/shop/x.js"],
      ["hamur:/shop/:a:answers", "/shop/"],
      ["hamur:/:a", "/_hamur/x.js"],
      ["hamur-1111111111111111", "/_hamur/x.js"],
      ["hamur-2222222222222222", "/shop/_hamur/x.js"],
      ["hamur-2222222222222222-answers", "/shop/"],
      ["other-cache", "/shop/_hamur/x.js"],
    ] as const)
      scope.stores.set(name, new Map([[`http://localhost${file}`, new Response("")]]))
    new Function("self", unregisterWorker(await createContext({ rootDir: own.root })))(scope.scope)
    await scope.dispatch("install")
    await scope.dispatch("activate")
    expect(scope.skipped).toBe(true)
    expect([...scope.stores.keys()].toSorted()).toEqual(["hamur-1111111111111111", "hamur:/:a", "other-cache"])
    expect(unregistered).toBe(true)
  }, 60_000)
})

describe("serviceWorker.generate", () => {
  const generated = (generate: string, extra = "") =>
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", serviceWorker: { generate: ${JSON.stringify(generate)}${extra} } }));`

  test("app/sw.ts beside generate fails the build, and so does public/sw.js beside generate", async () => {
    const both = await app({ "app/sw.ts": SW, "app/sw/reply.ts": REPLY }, generated("precache"))
    await expect(build(await createContext({ rootDir: both.root }))).rejects.toThrow(
      "HAMUR_E1382 serviceWorker.generate and app/sw.ts both define the service worker; keep one",
    )
    const own = await app({ "public/sw.js": "// own\n" }, generated("precache"))
    await expect(build(await createContext({ rootDir: own.root }))).rejects.toThrow(
      "HAMUR_E1383 public/sw.js and serviceWorker.generate both define the service worker; keep one",
    )
  }, 60_000)

  test("precache writes sw.js that installs hamur:<baseURL>:<revision> with the build's files and the home page, answers offline, and deletes the app's other caches", async () => {
    const { root } = await app(
      { "public/robots.txt": "User-agent: *\n", "public/big.bin": "x".repeat(64) },
      generated("precache"),
    )
    await build(await createContext({ rootDir: root }))
    const text = await readFile(join(root, ".output/public/sw.js"), "utf8")
    expect(text).not.toMatch(/^\s*(?:import|export)\s/m)
    expect((await createContext({ rootDir: root })).routeRules["/sw.js"]).toEqual({
      headers: { "cache-control": "no-cache" },
    })

    const scope = createPrecacheScope({ "/robots.txt": "User-agent: *\n", "/big.bin": "x".repeat(64) })
    new Function("self", text)(scope.scope)
    scope.stores.set("hamur:/:old", new Map())
    scope.stores.set("other-cache", new Map())
    await scope.dispatch("install")
    const [name] = [...scope.stores.keys()].filter((key) => key !== "hamur:/:old" && key !== "other-cache")
    expect(name).toMatch(/^hamur:\/:[0-9a-f]{16}$/)
    const cached = [...scope.stores.get(name!)!.keys()].map((key) => new URL(key).pathname)
    expect(cached).toContain("/robots.txt")
    expect(cached).toContain("/")
    expect(cached.some((path) => path.startsWith("/_hamur/"))).toBe(true)
    await scope.dispatch("activate")
    expect([...scope.stores.keys()].toSorted()).toEqual([name!, "other-cache"])
    expect(scope.claimed).toBe(true)
  }, 60_000)

  test("under ssr: false the worker of a static build opens an address that was not visited with 200.html, and a server preset's has none", async () => {
    const worker = async (preset: string) => {
      const { root } = await app(
        {
          "app/pages/item/[id].ts": `export default () => "<h1>item</h1>";`,
          "/rss.xml": `export default () => "<rss/>";`,
        },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", ssr: false, app: { baseURL: "/base/" }, serviceWorker: { generate: "precache" } }));`,
      )
      await build(await createContext({ rootDir: root }))
      const scope = createPrecacheScope({ "/base/200.html": "the shell" })
      new Function("self", await readFile(join(root, ".output/public/sw.js"), "utf8"))(scope.scope)
      await scope.dispatch("install")
      scope.offline = true
      return scope
    }
    const request = { url: "/base/item/1", mode: "navigate" }
    const single = await worker("static")
    expect(await (await single.request(request))!.text()).toBe("the shell")
    expect(await (await single.request({ url: "/base/_payloads.json?_b=b1" }))!.text()).toContain("_payloads.json")
    for (const url of ["/base/rss.xml", "/base/nothing"])
      await expect(single.request({ url, mode: "navigate" })).rejects.toThrow("Failed to fetch")
    await expect((await worker("bun")).request(request)).rejects.toThrow("Failed to fetch")
  }, 60_000)

  test("under ssr: false an offline navigation to a public file serviceWorker.exclude leaves out fails, and is not answered with 200.html", async () => {
    const { root } = await app(
      {
        "app/pages/[...rest].ts": `export default () => "<h1>any</h1>";`,
        "public/manual/a.html": "<h1>manual</h1>",
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", ssr: false, serviceWorker: { generate: "precache", exclude: ["public/manual/**"] } }));`,
    )
    await build(await createContext({ rootDir: root }))
    const scope = createPrecacheScope({ "/200.html": "the shell" })
    new Function("self", await readFile(join(root, ".output/public/sw.js"), "utf8"))(scope.scope)
    await scope.dispatch("install")
    scope.offline = true
    expect(await (await scope.request({ url: "/manual/other", mode: "navigate" }))!.text()).toBe("the shell")
    await expect(scope.request({ url: "/manual/a.html", mode: "navigate" })).rejects.toThrow("Failed to fetch")
  }, 60_000)

  test("unregister writes the unregistering worker without app/sw.ts, and the registration script unregisters", async () => {
    const { root } = await app({}, generated("unregister"))
    await build(await createContext({ rootDir: root }))
    const hamur = await createContext({ rootDir: root })
    expect(await readFile(join(root, ".output/public/sw.js"), "utf8")).toBe(unregisterWorker(hamur))
    expect(unregistersServiceWorker(hamur)).toBe(true)
    expect(registersServiceWorker(hamur)).toBe(false)
  }, 60_000)

  test("precache registers like app/sw.ts, and in dev only with serviceWorker.dev", async () => {
    const created = await app({}, generated("precache"))
    expect(registersServiceWorker(await createContext({ rootDir: created.root }))).toBe(true)
    expect(registersServiceWorker(await createContext({ rootDir: created.root, dev: true }))).toBe(false)
    const dev = await app({}, generated("precache", ", dev: true"))
    expect(registersServiceWorker(await createContext({ rootDir: dev.root, dev: true }))).toBe(true)
  })
})
