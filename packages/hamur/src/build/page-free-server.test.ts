import { afterEach, expect, test } from "bun:test"
import { rename } from "node:fs/promises"
import { buildServer } from "./server.ts"
import { doorFiles } from "./functions.ts"
import { dirname, join } from "node:path"
import seo from "../../../seo/src/index.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { link } from "../../../../tests/utils/links.ts"
import type { HamurConfig } from "../config/types.ts"
import { addAppPlugin, defineModule } from "../kit/index.ts"
import { createContext, type HamurContext } from "./context.ts"
import { build } from "./build.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function appOf(files: Record<string, string>, overrides: HamurConfig = {}, dev = false) {
  const app = await createApp(files)
  apps.push(app)
  const framework = overrides.framework ?? "html"
  await link(
    join(import.meta.dir, "../../../adapter-" + framework),
    join(app.root, "node_modules/@hamur/adapter-" + framework),
  )
  const peers = framework === "react" ? ["react", "react-dom"] : framework === "vue" ? ["vue"] : []
  for (const name of peers)
    await link(
      join(import.meta.dir, "../../../adapter-" + framework, "node_modules", name),
      join(app.root, "node_modules", name),
    )
  return createContext({ rootDir: app.root, overrides: { framework: "html", ...overrides }, dev })
}
const source = (app: HamurContext) => app.vfs.source("#hamur/server-entry", "server")
const route = { "GET /message": 'export default () => "ready";' }

const request = (path: string, method = "GET") =>
  new Request("http://x" + path, { method, headers: { accept: "text/html", "x-request-id": "same-test-request" } })

test("a raw API keeps the exact browser error response without loading pages at startup", async () => {
  const app = await appOf(
    {
      ...route,
      "GET /boom": 'export default ()=>{throw new Error("private detail")};',
    },
    { server: { trustProxy: true, csp: { mode: "hash" } } },
  )
  const text = await source(app)
  for (const line of [
    "createPages",
    "componentHandlers",
    "#hamur/server-islands",
    "import * as adapter",
    "import layouts",
    "import documents",
    "import routes",
    "composeEndpoint",
    "#hamur/server-handlers",
  ])
    expect(text).not.toContain(line)
  expect(text).toContain("loadErrorRenderer")
  expect(text).toContain("createRoute")
  const { server } = await build(app)
  const { inputs } = server.metafile!
  const entry = Object.keys(inputs).find((id) => id.endsWith("#hamur/server-entry"))!
  expect(entry).toBeDefined()
  const eager = new Set([entry])
  for (const id of eager)
    for (const edge of inputs[id]?.imports ?? []) if (edge.kind !== "dynamic-import") eager.add(edge.path)
  for (const file of [
    "app/head.ts",
    "app/app.ts",
    "handler/pages.ts",
    "handler/page-document.ts",
    "handler/render.ts",
    "handler/standalone.ts",
    "adapter-html/src/runtime/server.ts",
  ])
    expect([...eager].some((id) => id.endsWith(file))).toBe(false)
  const { slim, full } = await bothEntries(app)
  for (const [path, method] of [
    ["/missing", "GET"],
    ["/boom", "GET"],
    ["/missing", "HEAD"],
    ["/missing?_fn=unknown", "POST"],
    ["/%zz", "GET"],
    ["/_hamur/fn/gone", "GET"],
    ["/_hamur/islands/Unknown", "GET"],
    ["/_hamur/components/Unknown", "GET"],
    ["/_hamur/components/Unknown", "DELETE"],
    ["/_hamur/islands/Unknown", "DELETE"],
  ] as const) {
    const a: Response = await slim.fetch(request(path, method))
    const b: Response = await full.fetch(request(path, method))
    expect(a.status).toBe(b.status)
    expect([...a.headers]).toEqual([...b.headers])
    const html = await a.text()
    expect(html).toBe(await b.text())
    if (method === "GET" && (path === "/missing" || path === "/boom")) {
      expect(a.status).toBe(path === "/boom" ? 500 : 404)
      expect(a.headers.has("content-security-policy")).toBe(true)
      expect(html).toContain("<html")
      expect(html).not.toContain("private detail")
    }
  }
  const missing = await slim.renderPage(request("/missing"))
  expect(missing.status).toBe(404)
  expect(missing.error).toBeUndefined()
  expect(missing.html).toBe((await full.renderPage(request("/missing"))).html)
  for (const kind of ["fn", "components", "islands"]) {
    const stale = await slim.fetch(new Request(`http://x/_hamur/${kind}/gone`, { headers: { "x-hamur-build": "old" } }))
    expect(stale.status).toBe(409)
    expect(stale.headers.get("x-hamur-fn")).toBe(kind === "fn" ? "reload" : null)
    expect(await stale.json()).toEqual({ reload: true })
  }
}, 30000)

test("an HTTP handler still answers calls by id without pages", async () => {
  const app = await appOf({
    "server/index.ts": 'export {item} from "./item.ts";',
    "server/item.ts":
      'import {defineHandler} from "hamur/server"; export const item=defineHandler({route:"/item",method:"GET",handler:()=>"answer"})',
    "plugin request":
      'export default server=>{server.hooks.hook("request",event=>event.response.headers.set("x-api","item"))}',
  })
  const text = await source(app)
  expect(text).not.toContain("createPages")
  expect(text).toContain("composeEndpoint")
  await build(app)
  const entry = await import(join(app.options.outputDir, "server/index.mjs"))
  const id = doorFiles(app)[0]!.exports[0]!.id
  for (const path of ["/item", "/_hamur/fn/" + id]) {
    const result = await entry.fetch(request(path))
    expect(result.status).toBe(200)
    expect(result.headers.get("x-api")).toBe("item")
    expect(await result.text()).toContain("answer")
  }
}, 30000)

const headPlugin = 'export default app=>{app.head.push({title:"Head from plugin"})}'
for (const [file, code, path, expected] of [
  ["app/pages/index.ts", 'export default ()=>"<b>home</b>"', "/", "<b>home</b>"],
  ["app/pages/_not-found.ts", 'export default ()=>"<b>lost</b>"', "/lost", "<b>lost</b>"],
  ["app/error.ts", 'export default ()=>"<b>failed</b>"', "/lost", "<b>failed</b>"],
  [
    "plugin html",
    'export default ({hooks})=>{hooks.hook("render:html",parts=>{parts.head.push("<meta name=added>")})}',
    "/lost",
    "<meta name=added>",
  ],
  ["app/plugins/head.server.ts", headPlugin, "/lost", "Head from plugin"],
  ["modules/custom/head.ts", headPlugin, "/lost", "Head from plugin"],
] as const) {
  test(`the generated entry renders ${file}`, async () => {
    const use = file.startsWith("modules/")
      ? [
          defineModule({
            meta: { name: "custom" },
            setup() {
              addAppPlugin(join(apps.at(-1)!.root, file))
            },
          })(),
        ]
      : []
    const app = await appOf({ ...route, [file]: code }, { use })
    const text = await source(app)
    if (file === "app/pages/index.ts")
      for (const name of ["composeEndpoint", "shellStep", "submitForm"]) expect(text).not.toContain(name)
    for (const line of ["createPages", "import * as adapter", "import layouts", "import documents", "import routes"])
      expect(text.includes(line)).toBe(file.startsWith("app/pages/") || file === "app/error.ts")
    await build(app)
    const entry = await import(join(app.options.outputDir, "server/index.mjs"))
    expect(await (await entry.fetch(request(path))).text()).toContain(expected)
    if (file === "app/pages/index.ts") {
      expect((await entry.fetch(request("/?_fn=gone", "POST"))).status).toBe(404)
      const failure = await entry.fetch(request("/", "POST"))
      expect([failure.status, failure.headers.get("allow")]).toEqual([405, "GET, HEAD"])
    }
  }, 30000)
}

test("a server component renders without a page", async () => {
  const app = await appOf({ ...route, "app/components/Cart.server.ts": 'export default ()=>"<p>your cart</p>"' })
  expect(await source(app)).toContain("componentHandlers")
  await build(app)
  const entry = await import(join(app.options.outputDir, "server/index.mjs"))
  const result = await entry.fetch(request("/_hamur/components/Cart"))
  expect(result.status).toBe(200)
  expect((await result.json()).html).toContain("<p>your cart</p>")
}, 30000)

test("a server island can render without a page", async () => {
  const app = await appOf(
    { ...route, "app/server-islands/Cart.ts": 'export default ()=>"<p>your cart</p>"' },
    { islands: true },
  )
  expect(await source(app)).toContain("createPages")
  await build(app)
  const entry = await import(join(app.options.outputDir, "server/index.mjs"))
  expect(await source(app)).toContain("componentHandlers")
  const result = await entry.fetch(request("/_hamur/islands/Cart"))
  expect(result.status).toBe(200)
  expect(await result.text()).toContain("your cart")
}, 30000)

test("development keeps the full entry and indirect imports do not select pages", async () => {
  const dev = await source(await appOf(route, {}, true))
  for (const name of ["createPages", "shellStep", "submitForm"]) expect(dev).toContain(name)
  const examples: Record<string, string>[] = [
    {
      "GET /render": 'import {draw} from "../draw.ts"; export default ()=>draw()',
      "server/draw.ts": 'export {renderPage as draw} from "hamur/test"',
    },
    { "plugin keys": 'export default server=>{const key="ho"+"oks";server[key].hook("ren"+"der:html",()=>{})}' },
    { "GET /dynamic": "export default name=>import(name)" },
    {
      "server/index.ts": 'export {load} from "./load.ts";',
      "server/load.ts":
        'import {defineHandler} from "hamur/server"; export const load=defineHandler({method:"GET",handler:()=>1})',
    },
  ]
  for (const files of examples) expect(await source(await appOf(files))).not.toContain("createPages")
})

test("a cold HTML failure uses the request nonce in the policy and the document", async () => {
  const app = await appOf(
    { "GET /boom": 'export default ()=>{throw new Error("private detail")};' },
    { server: { csp: { mode: "nonce" }, logLevel: "silent" } },
  )
  expect(await source(app)).not.toContain("createPages")
  await build(app)
  const entry = await import(join(app.options.outputDir, "server/index.mjs"))
  const responses: Response[] = await Promise.all([entry.fetch(request("/boom")), entry.fetch(request("/missing"))])
  expect(responses.map((r) => r.status)).toEqual([500, 404])
  const policies = new Set<string>()
  for (const response of responses) {
    const policy = response.headers.get("content-security-policy")!
    const nonce = policy.match(/'nonce-([^']+)'/)?.[1]
    expect(nonce).toBeDefined()
    const html = await response.text()
    expect(html).toContain(`nonce="${nonce}"`)
    expect(html).not.toContain("private detail")
    policies.add(policy)
  }
  expect(policies.size).toBe(2)
}, 30000)

test("a re-exported plugin can change the head on a missing page", async () => {
  const app = await appOf({
    ...route,
    "plugin extra": 'export { setup as default } from "../extra.ts"',
    "server/extra.ts": `export const setup=server=>{server.hooks.hook("render:html",parts=>{parts.head.push('<meta name=extra>')})}`,
  })
  expect(await source(app)).not.toContain("createPages")
  await build(app)
  const entry = await import(join(app.options.outputDir, "server/index.mjs"))
  expect(await (await entry.fetch(request("/lost"))).text()).toContain("<meta name=extra>")
}, 30000)

test("a computed plugin import can install a render hook", async () => {
  const app = await appOf({
    ...route,
    "plugin extra": `export default async server=>{
 const source="export default s=>s.hooks.hook('render:html',parts=>{parts.head.push('<meta name=dynamic>')})"
 const url="data:text/javascript,"+encodeURIComponent(source)
 const setup=(await import(url)).default
 setup(server)
 }`,
  })
  expect(await source(app)).not.toContain("createPages")
  await build(app)
  const entry = await import(join(app.options.outputDir, "server/index.mjs"))
  expect(await (await entry.fetch(request("/lost"))).text()).toContain("<meta name=dynamic>")
}, 30000)

test("a site with no server routes renders without endpoint handlers", async () => {
  const app = await appOf({ "app/pages/index.ts": 'export default ()=>"<p>item</p>"' })
  const text = await source(app)
  for (const name of ["createRoute", "#hamur/server-routes", "composeEndpoint", "shellStep", "submitForm"])
    expect(text).not.toContain(name)
  await build(app)
  const entry = await import(join(app.options.outputDir, "server/index.mjs"))
  expect(await (await entry.fetch(request("/"))).text()).toContain("<p>item</p>")
  expect((await entry.fetch(request("/missing"))).status).toBe(404)
}, 30000)

test("a page with a callable POST handler can submit a form", async () => {
  const app = await appOf({
    "app/pages/index.ts": 'export default ()=>"<p>item</p>"',
    "server/index.ts": 'export {save} from "./save.ts";',
    "server/save.ts": `import {defineHandler} from "hamur/server"
 export const save=defineHandler({route:"/save",method:"POST",handler:(input,{event})=>{
 event.response.headers.set("x-saved",input.title)
 return "ok"
 }})`,
  })
  expect(await source(app)).toContain("submitForm")
  await build(app)
  const id = doorFiles(app)[0]!.exports[0]!.id
  const entry = await import(join(app.options.outputDir, "server/index.mjs"))
  const result = await entry.fetch(
    new Request("http://x/?_fn=" + id + ":one", {
      method: "POST",
      headers: { accept: "text/html" },
      body: new URLSearchParams({ title: "note" }),
    }),
  )
  expect(result.status).toBe(200)
  expect(result.headers.get("x-saved")).toBe("note")
  expect(await result.text()).toContain("<p>item</p>")
}, 30000)

async function bothEntries(app: HamurContext) {
  const out = app.options.outputDir
  await rename(join(out, "server"), join(out, "api"))
  const slim = await import(join(out, "api/index.mjs"))
  // An unused layout selects the complete renderer with the same client manifest and build ID.
  const file = join(app.options.rootDir, "unused.ts")
  await Bun.write(file, "export default () => null")
  app.layouts.push({ name: "unused", file })
  expect(await source(app)).toContain("createPages")
  await buildServer(app)
  const full = await import(join(out, "server/index.mjs"))
  return { slim, full }
}

for (const framework of ["html", "react", "vue"] as const) {
  test(`${framework} renders the same head, HTML hook and policy on the first failure with or without pages`, async () => {
    const app = await appOf(
      {
        ...route,
        "GET /boom": 'export default ()=>{throw new Error("private detail")}',
        "hamur.config.ts": `import {defineConfig} from "hamur"
          import base from "./layers/base/hamur.config.ts"
          export default defineConfig(()=>({use:[base()]}))`,
        "layers/base/hamur.config.ts": 'import {defineConfig} from "hamur"; export default defineConfig(()=>({}))',
        "layers/base/app/plugins/head.server.ts": headPlugin,
        "plugin html": `export default async ({hooks})=>{
        await Promise.resolve()
        hooks.hook("render:html",parts=>parts.head.push('<meta name="from-server">'))
      }`,
      },
      { framework, server: { trustProxy: true, csp: { mode: "hash" }, logLevel: "silent" } },
    )
    expect(await source(app)).not.toContain("createPages")
    await build(app)
    const { slim, full } = await bothEntries(app)
    for (const entry of [slim, full]) expect(await (await entry.fetch(request("/message"))).text()).toBe("ready")
    for (const path of ["/missing", "/boom"]) {
      const a: Response = await slim.fetch(request(path))
      const b: Response = await full.fetch(request(path))
      expect(a.status).toBe(path === "/missing" ? 404 : 500)
      expect(a.status).toBe(b.status)
      expect([...a.headers]).toEqual([...b.headers])
      const html = await a.text()
      expect(html).toBe(await b.text())
      expect(html).toContain("Head from plugin")
      expect(html).toContain('<meta name="from-server">')
    }
    const a = await slim.renderPage(request("/missing"))
    const b = await full.renderPage(request("/missing"))
    expect([a.status, [...a.headers], a.html, a.payload, a.error]).toEqual([
      b.status,
      [...b.headers],
      b.html,
      b.payload,
      b.error,
    ])
  }, 30000)
}

const json = {
  "server/index.ts": 'export {hello} from "./hello.ts"',
  "server/hello.ts": `import {defineHandler} from "hamur/server"
    export const hello=defineHandler({route:"/json",method:"GET",handler:()=>({message:"Hello, World!"})})`,
}
const profile = {
  "server/index.ts": `import {defineServer} from "hamur/server"
    import {mark,api} from "./setup.ts"
    export default defineServer({plugins:[api],middleware:[{route:"/**",handler:mark}]})
    export {profile,unavailable} from "./routes.ts"`,
  "server/setup.ts": `import {defineMiddleware,definePlugin} from "hamur/server"
    export const mark=defineMiddleware(({event,next})=>{event.response.headers.set("x-match","all");return next()})
    export const api=definePlugin(async server=>{
      await Promise.resolve()
      server.hooks.hook("request",event=>event.response.headers.set("x-api","profile"))
    })`,
  "server/routes.ts": `import {defineHandler,useSession,createError} from "hamur/server"
    import {user} from "profile-model"
    export const profile=defineHandler({route:"/json",method:"GET",handler:async (_,{event})=>{
      const session=await useSession(event,{password:"x".repeat(48)})
      return {user:user.parse(session.data.user??"visitor")}
    }})
    export const unavailable=defineHandler({route:"/unavailable",method:"GET",handler:()=>{throw createError({status:503,message:"Profile unavailable"})}})`,
  "node_modules/profile-model/package.json": JSON.stringify({
    name: "profile-model",
    type: "module",
    exports: "./index.js",
    dependencies: { zod: "^4" },
  }),
  "node_modules/profile-model/index.js": 'import {z} from "zod";export const user=z.string().min(1)',
  "public/contact.txt": "contact",
}
const site = {
  "app/pages/page/[name].tsx": `import {useRoute} from "@hamur/adapter-react"
    export const meta={scripts:false}
    export default function Page(){return <h1>Hello, {String(useRoute().params.name)}!</h1>}`,
}

// Follow emitted imports. A module in metafile.inputs may have contributed no bytes after tree shaking.
async function heldParts(server: Bun.BuildOutput, framework: string) {
  const { outputs } = server.metafile!
  const eager = new Set(["./index.mjs"])
  expect(outputs["./index.mjs"]).toBeDefined()
  for (const id of eager)
    for (const edge of outputs[id]?.imports ?? []) if (edge.kind !== "dynamic-import") eager.add(edge.path)
  const files = [
    "presets/node-bridge.ts",
    "server/node-handler.ts",
    "presets/bun-pubsub.ts",
    "presets/bun-cron.ts",
    "presets/bun-sockets.ts",
    "presets/socket-listener.ts",
    "presets/encode.ts",
    "presets/static-routes.ts",
    "server/socket-peers.ts",
    "handler/pages.ts",
    "handler/render.ts",
    "handler/rendering.ts",
    "handler/standalone.ts",
    "app/head.ts",
    "handler/page-options.ts",
    `adapter-${framework}/src/runtime/server.ts`,
  ]
  const held = { startup: new Set<string>(), lazy: new Set<string>() }
  for (const [id, output] of Object.entries(outputs)) {
    const parts = eager.has(id) ? held.startup : held.lazy
    for (const [path, input] of Object.entries(output.inputs)) {
      const name = files.find((file) => path.endsWith(file))
      if (name && input.bytesInOutput > 0) parts.add(name)
    }
  }
  // These functions share files with the method checks and the unknown-name responses.
  for (const output of server.outputs) {
    if (!output.path.endsWith(".mjs")) continue
    const file = Object.keys(outputs).find((id) => output.path.endsWith(id.slice(1)))
    expect(file).toBeDefined()
    const parts = eager.has(file!) ? held.startup : held.lazy
    const code = await output.text()
    for (const name of ["createRoute", "composeEndpoint", "submitForm", "shellStep", "serveComponent", "serveIsland"])
      if (code.includes(`function ${name}(`)) parts.add(name)
  }
  return held
}

for (const [name, framework, files] of [
  ["JSON", "html", json],
  ["profile with SEO, a package and middleware", "html", profile],
  ["React API", "react", json],
  ["React page", "react", site],
] as const) {
  test(`server graph for ${name}`, async () => {
    const app = await appOf(files, {
      framework,
      ...(files === profile
        ? { use: [seo({ robots: { groups: [{ userAgent: "*", disallow: ["/private"] }] } })] }
        : {}),
    })
    if (files === profile) {
      const forms = dirname(
        Bun.resolveSync("@angular/forms/package.json", join(import.meta.dir, "../../../adapter-angular")),
      )
      await link(dirname(Bun.resolveSync("zod/package.json", forms)), join(app.options.rootDir, "node_modules/zod"))
    }
    const { server } = await build(app)
    const common = ["presets/encode.ts", "presets/static-routes.ts", "presets/socket-listener.ts"]
    const renderer = [
      "app/head.ts",
      `adapter-${framework}/src/runtime/server.ts`,
      "handler/rendering.ts",
      "handler/standalone.ts",
    ]
    expect(await heldParts(server, framework)).toEqual(
      files === site
        ? {
            startup: new Set([
              ...common,
              ...renderer,
              "handler/pages.ts",
              "handler/page-options.ts",
              "handler/render.ts",
            ]),
            lazy: new Set<string>(),
          }
        : {
            startup: new Set([...common, "createRoute", "composeEndpoint"]),
            lazy: new Set([...renderer, "server/socket-peers.ts"]),
          },
    )
    const entry = await import(join(app.options.outputDir, "server/index.mjs"))
    const response = await entry.fetch(request(files === site ? "/page/World" : "/json"))
    expect(response.status).toBe(200)
    if (files === profile) {
      expect(response.headers.get("x-match")).toBe("all")
      expect(response.headers.get("x-api")).toBe("profile")
      expect(await response.json()).toEqual({ user: "visitor" })
    } else if (files === site) expect(await response.text()).toContain("World")
    else expect(await response.json()).toEqual({ message: "Hello, World!" })
  }, 30000)
}
