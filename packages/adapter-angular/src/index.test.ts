import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { createAppContext, createAsyncData, createHead, createState as createAppState, cspHash } from "hamur/adapter"
import type {
  AdapterBuildContext,
  Handler,
  KeptUnit,
  RenderContext,
  RenderEntry,
  RenderTree,
  ResolvedRoute,
} from "hamur/adapter"
import { createError, isHamurError, isRedirect, withBase } from "hamur/app"
import { nameNavigateTo } from "../../hamur/src/app/island-navigate.ts"
import { setIslandNavigateError } from "../../hamur/src/app/island-target.ts"
import { setNavigationHookTarget } from "../../hamur/src/app/navigation.ts"
import { beginIslandPage, markIsland, renderedIslands } from "../../hamur/src/app/island.ts"
import { beginServerIslands } from "../../hamur/src/app/server-island.ts"
import { createDocumentCookieJar } from "../../hamur/src/app/cookie.ts"
import type { AppContext, PendingRun } from "hamur/app"
import type { Injector as InjectorType, Type } from "@angular/core"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { linkPackages, serveOutput, type ServedOutput } from "../../../tests/utils/app.ts"
import { COVERED, DECLARATIONS, LEVELS, italics, readsPages, shown } from "../../../tests/utils/page-reads.ts"
import { compileStep, linkStep } from "./compile.ts"
import { FakeElement } from "../../../tests/utils/fake-dom.ts"
import { badge, counter, recordConnects, toggle } from "../../../tests/utils/island-reference.ts"
import { appGlobal } from "../../hamur/src/shared/app-id.ts"
import { stringify } from "../../hamur/src/shared/serialize.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../hamur/src/config/use.ts"))

const TEST_ROOT = resolve(import.meta.dir, "../test")
const build_: AdapterBuildContext = {
  target: "server",
  dev: false,
  hmr: false,
  rootDir: TEST_ROOT,
  buildDir: join(TEST_ROOT, ".hamur"),
}
const compile = compileStep(build_)
const link = linkStep(build_)
const OWN = /[\\/]adapter-angular[\\/](?:src|test)[\\/](?!.*\.(?:test|d)\.ts$).+\.ts$/
// The compiler holds the names the linker looks for, and the linker itself imports it: never linked.
const ANGULAR = /[\\/]@angular[\\/](?!compiler)[^\\/]+[\\/]fesm2022[\\/].+\.mjs$/

Bun.plugin({
  name: "hamur-angular-test",
  setup(builder) {
    builder.onLoad({ filter: OWN }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await compile.transform(code, { id: path, loader: "ts", target: "server", dev: false })
      return out && typeof out === "object" ? { contents: out.code, loader: "js" } : { contents: code, loader: "ts" }
    })
    builder.onLoad({ filter: ANGULAR }, async ({ path }) => {
      const code = await Bun.file(path).text()
      const out = await link.transform(code, { id: path, loader: "js", target: "server", dev: false })
      return { contents: typeof out === "string" ? out : code, loader: "js" }
    })
  },
})

const { render, renderComponent } = await import("./runtime/server.ts")
const routing = await import("./routing.ts")
const linking = await import("./link.ts")
const dataApi = await import("./data.ts")
const headApi = await import("./head.ts")
const errorApi = await import("./error.ts")
const stateApi = await import("./state.ts")
const requestApi = await import("./request.ts")
const formApi = await import("./form.ts")
const { createState, hamurProviders, HAMUR_LEVEL, mode } = await import("./context.ts")
const { Injector, runInInjectionContext } = await import("@angular/core")
const { default: DefaultErrorPage } = await import("./error-page.ts")
const { PLUGIN_VALUE } = await import("../test/app/token.ts")
const page = async (name: string) => (await import(`../test/app/${name}.ts`)).default as unknown

const Home = await page("pages/index")
const Layout = await page("layouts/default")
const AppRoot = await page("app")
const ErrorPage = await page("error")

function route(overrides: Partial<ResolvedRoute> = {}): ResolvedRoute {
  return {
    name: "index",
    path: "/",
    fullPath: "/",
    params: {},
    query: {},
    search: {},
    hash: "",
    meta: {},
    matched: [],
    ...overrides,
  }
}

const makeApp = (): AppContext =>
  createAppContext({ state: createAppState(), config: { public: {} } as AppContext["config"], head: createHead() })

function context(components: RenderEntry[], overrides: Partial<RenderContext> = {}): RenderContext {
  return {
    url: new URL("http://localhost/"),
    route: route(),
    tree: { components },
    payload: {},
    head: createHead(),
    app: makeApp(),
    stream: false,
    baseURL: "/",
    href: (to) => withBase(to as string, "/"),
    ...overrides,
  }
}

const bodyOf = async (components: RenderEntry[], overrides: Partial<RenderContext> = {}) => {
  const result = await render(context(components, overrides))
  return result.body as string
}

const failure = async (name: string): Promise<unknown> => {
  try {
    await render(context([{ id: name, component: await page(`pages/${name}`) }]))
  } catch (error) {
    return error
  }
  throw new Error(`pages/${name} rendered`)
}

describe("a script-free page", () => {
  const scriptFree = (): Partial<RenderContext> => ({ route: route({ meta: { scripts: false } }) })
  const deferred = async () => [{ id: "script-free", component: await page("pages/script-free") }]

  test("a @defer (hydrate on viewport) block's main content is in the HTML of the script-free page", async () => {
    const body = await bodyOf(await deferred(), scriptFree())
    expect(body).toContain("deferred main content")
    expect(body).not.toContain("deferred placeholder")
  }, 60_000)

  test("the document holds no ngh, nghm, contract, replay or hamur-state, and no hash goes to scriptHashes", async () => {
    const scriptHashes: string[] = []
    const result = await render(context(await deferred(), { ...scriptFree(), scriptHashes }))
    const body = result.body as string
    expect(body).toContain("<h1>Script free</h1>")
    expect(body).not.toMatch(/\bngh=|<!--ngh|<script/)
    expect(body).toContain("ng-server-context=")
    expect(body).toContain("ng-version=")
    expect(result.teleports).toBeUndefined()
    expect(scriptHashes).toEqual([])
  }, 60_000)

  test("a page that is not script-free keeps its state", async () => {
    const result = await render(context(await deferred()))
    expect(result.body as string).toContain('<script id="hamur-state"')
    expect(result.teleports).toEqual({ body: "<!--nghm-->" })
  }, 60_000)
})

describe("render", () => {
  test("a page renders inside <hamur-app> after Angular's body scripts, with its state script, its styles as head and the marker as teleports.body", async () => {
    const result = await render(context([{ id: "index", component: Home }]))
    const body = result.body as string
    expect(body).toMatch(
      /^<script id="ng-event-dispatch-contract">[\s\S]+?<\/script><script>window\.__jsaction_bootstrap\(document\.body,"hamur",\["click"\],\[\]\);<\/script><hamur-app ng-version="[^"]+" ngh="\d+" ng-server-context="other">[\s\S]*<h1[^>]*>Home<\/h1>[\s\S]*<\/hamur-app><script id="hamur-state" type="application\/json">[\s\S]*<\/script>$/,
    )
    expect(body).toMatch(/<hamur-outlet[^>]*><\/hamur-outlet>/)
    expect(body).not.toContain("<!--nghm-->")
    expect(result.teleports).toEqual({ body: "<!--nghm-->" })
    expect(result.head).toMatch(/^<style ng-app-id="hamur">[\s\S]*rgb\(1, 2, 3\)[\s\S]*<\/style>$/)
  }, 60_000)

  test("Angular's <title> and <meta> are not in the answer", async () => {
    const result = await render(context([{ id: "index", component: Home }]))
    const text = `${result.head}${result.body}`
    expect(text).not.toContain("Angular title")
    expect(text).not.toContain("angular-meta")
    expect(text).not.toContain("<title")
  })

  test("a layout places the page as the next sibling of its empty hamur-outlet", async () => {
    const body = await bodyOf([
      { id: "layout:default", component: Layout },
      { id: "index", component: Home },
    ])
    expect(body).toMatch(
      /<div[^>]* class="layout"[^>]*>\s*<header[^>]*>Layout<\/header>\s*<hamur-outlet[^>]*><\/hamur-outlet>(?:<!--[^>]*-->)*<ng-component[^>]*>\s*<main[^>]*>\s*<h1[^>]*>Home<\/h1>/,
    )
  })

  test("the app root wraps the layout and the page", async () => {
    const body = await bodyOf([
      { id: "app:root", component: AppRoot },
      { id: "layout:default", component: Layout },
      { id: "index", component: Home },
    ])
    expect(body).toMatch(/App root<\/p>[\s\S]*<header[^>]*>Layout<\/header>[\s\S]*<h1[^>]*>Home<\/h1>/)
  })

  test("a tree entry's props reach the inputs the component declares and no other", async () => {
    const body = await bodyOf([
      { id: "props", component: await page("pages/props"), props: { slug: "hello", other: 1 } },
    ])
    expect(body).toContain("Slug: hello")
  })

  test("the error page receives error and clearError as inputs", async () => {
    const error = { status: 404, statusText: "Not Found", message: "Page not found", url: "/x" }
    const body = await bodyOf([{ id: "error", component: ErrorPage, props: { error, clearError: () => {} } }])
    expect(body).toContain("404 Page not found")
    expect(body).toContain("clearError: function")
    const fallback = await bodyOf(
      [{ id: "error", component: DefaultErrorPage, props: { error, clearError: () => {} } }],
      { baseURL: "/shop/", href: (to) => withBase(to as string, "/shop/") },
    )
    expect(fallback).toContain('href="/shop/"')
    expect(fallback).toMatch(/<h1[^>]*>404<\/h1>[\s\S]*<p[^>]*>Page not found<\/p>/)
  })

  test("the render waits for a pending task of the page's data", async () => {
    expect(await bodyOf([{ id: "data", component: await page("pages/data") }])).toContain("Data: loaded")
  })

  test("a redirect thrown in a page's constructor rejects the render with the redirect", async () => {
    const error = await failure("redirect")
    expect(isRedirect(error)).toBe(true)
    expect(error).toMatchObject({ to: "/to", status: 302 })
  })

  test("notFound() in a page's constructor rejects the render with a 404", async () => {
    const error = await failure("missing")
    expect(isHamurError(error) && error.status).toBe(404)
  })

  test("any other throw, in a constructor or a template, rejects the render with the thrown error", async () => {
    expect(((await failure("boom")) as Error).message).toBe("k35-secret")
    expect(((await failure("template-throw")) as Error).message).toBe("template threw")
  })
})

describe("app:adapter", () => {
  test("app.adapter is the AngularSetup, the hook runs once per app context before the application, and a provider it pushes is injectable in a page", async () => {
    const app = makeApp()
    const calls: unknown[] = []
    app.hooks.hook("app:adapter", (setup) => {
      calls.push(setup)
      const { providers, injector } = setup as { providers: unknown[]; injector: unknown }
      expect(injector).toBeUndefined()
      providers.push({ provide: PLUGIN_VALUE, useValue: "ran" })
    })
    const Plugin = await page("pages/plugin")
    expect(await bodyOf([{ id: "plugin", component: Plugin }], { app })).toContain("Plugin: ran")
    expect(await bodyOf([{ id: "plugin", component: Plugin }], { app })).toContain("Plugin: ran")
    expect(calls).toHaveLength(1)
    expect(app.adapter).toBe(calls[0])
    expect((app.adapter as { injector: unknown }).injector).toBeDefined()
  })
})

describe("CSP", () => {
  test("with a nonce, every inline <script> and <style> Angular writes carries it and no ngCspNonce attribute is written", async () => {
    const result = await render(context([{ id: "index", component: Home }], { nonce: "n0nce" }))
    const html = `${result.head}${result.body}`
    const tags = html.match(/<(?:script|style)\b[^>]*>/g)!
    expect(tags.length).toBeGreaterThanOrEqual(4)
    for (const tag of tags) expect(tag).toContain(' nonce="n0nce"')
    expect(html).not.toContain("ngCspNonce")
  })

  test("on a hash document the hashes of the event-dispatch contract and the replay script are pushed", async () => {
    const scriptHashes: string[] = []
    const result = await render(context([{ id: "index", component: Home }], { scriptHashes }))
    const scripts = [
      ...(result.body as string).matchAll(/<script(?![^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/g),
    ]
    expect(scripts).toHaveLength(2)
    expect(scriptHashes).toEqual(await Promise.all(scripts.map(([, text]) => cspHash(text!))))
  })
})

describe("renderComponent", () => {
  test("each island is an application with its idPrefix; its replay script is scoped to its element and only the first island returns the contract, as head", async () => {
    const app = makeApp()
    const island = (idPrefix: string) =>
      renderComponent(Home, {}, { app, url: new URL("http://localhost/"), route: route(), baseURL: "/", idPrefix })
    const one = await island("i1")
    const two = await island("i2")
    expect(one.head).toStartWith('<script id="ng-event-dispatch-contract">')
    expect(two.head).not.toContain("ng-event-dispatch-contract")
    expect(one.html).not.toContain("ng-event-dispatch-contract")
    expect(one.html).toContain('window.__jsaction_bootstrap(document.currentScript.parentElement,"i1",')
    expect(two.html).toContain('window.__jsaction_bootstrap(document.currentScript.parentElement,"i2",')
    expect(one.html.match(/<([a-z][\w-]*)/)?.[1], 'the "visible" directive observes the first element child').toBe(
      "hamur-app",
    )
    expect(two.html).toContain('<script id="i2-state" type="application/json">')
    expect(two.head).toContain('<style ng-app-id="i2">')
  }, 60_000)
})

const EXECUTED = /<script(?![^>]*application\/json)[^>]*>([\s\S]*?)<\/script>/g

describe("islands", () => {
  const islandPage = async (scriptHashes?: string[], element?: string, name = "islands") => {
    const app = makeApp()
    if (element) {
      const { setupOf } = await import("./context.ts")
      const { HAMUR_ISLAND_ELEMENT } = await import("./island.ts")
      setupOf(app).setup.providers.push({ provide: HAMUR_ISLAND_ELEMENT, useValue: element })
    }
    markIsland(await page("components/Tally"), "islands/Tally")
    beginIslandPage(app, {
      file: `app/pages/${name}.ts`,
      library: "angular",
      render: renderComponent,
      context: {
        app,
        url: new URL("http://localhost/"),
        route: route(),
        baseURL: "/",
        ...(scriptHashes ? { scriptHashes } : {}),
      },
    })
    beginServerIslands(app, { names: new Set(["Cart"]), seal: async (name, text) => `sealed-${name}-${text.length}` })
    const body = await bodyOf([{ id: name, component: await page(`pages/${name}`) }], { app })
    const islands = [...body.matchAll(/<hamur-island([^>]*)>([\s\S]*?)<\/hamur-island>/g)].map(
      ([, attributes, html]) => ({
        attributes: attributes!,
        html: html!,
      }),
    )
    return { body, islands, head: renderedIslands(app)!.head.join("") }
  }

  test("an island page writes each island's own application in <hamur-island>, the only island's fallback and the server island's", async () => {
    const { body, islands } = await islandPage()
    expect(islands).toHaveLength(3)
    const [only, slow, fast] = islands as [(typeof islands)[0], (typeof islands)[0], (typeof islands)[0]]
    expect(only.attributes).toContain(' uid="i0"')
    expect(only.attributes).toContain(' on="only"')
    expect(only.attributes).not.toContain(" ssr")
    expect(only.html).toContain('<p id="only-fallback">Only waiting</p>')
    expect(only.html).not.toContain("<hamur-app")
    expect(slow.attributes).toContain(' uid="i1"')
    expect(slow.attributes).toContain(' ssr=""')
    expect(slow.html).toMatch(/<hamur-app[^>]*ngh=[\s\S]*>Slow 0<\/button>/)
    expect(slow.html).toContain('<script id="i1-state" type="application/json">')
    expect(fast.attributes).toContain(' on="visible"')
    expect(fast.attributes).toContain(' persist="fast"')
    expect(fast.html).toContain(">Fast 0</button>")
    expect(body).toMatch(
      /<hamur-server-island[^>]*\bname="Cart"[^>]*\bp="sealed-Cart-\d+"[^>]*>\s*<p id="cart-fallback">Cart loading<\/p>/,
    )
  }, 60_000)

  test("the contract is in the page's head once, in no island, and each replay script names its element", async () => {
    const { islands, head } = await islandPage()
    const [, slow, fast] = islands as [(typeof islands)[0], (typeof islands)[0], (typeof islands)[0]]
    expect(head.split('<script id="ng-event-dispatch-contract">')).toHaveLength(2)
    for (const island of islands) expect(island.html).not.toContain("ng-event-dispatch-contract")
    expect(slow.html).toContain('window.__jsaction_bootstrap(document.currentScript.parentElement,"i1",["click"],[]);')
    expect(fast.html).toContain('window.__jsaction_bootstrap(document.currentScript.parentElement,"i2",["click"],[]);')
    for (const island of islands) expect(island.html).not.toContain("__jsaction_bootstrap(document.body")
  }, 60_000)

  test("under the app id shop each island is <shop-island> inside <hamur-island>, which the islands runtime reads", async () => {
    const { body } = await islandPage(undefined, "shop-island")
    const hosts = [
      ...body.matchAll(/<hamur-island[^>]*>\s*<shop-island([^>]*)>([\s\S]*?)<\/shop-island>\s*<\/hamur-island>/g),
    ]
    expect(hosts).toHaveLength(3)
    const [only, slow, fast] = hosts.map(([, attributes, html]) => ({ attributes: attributes!, html: html! })) as [
      { attributes: string; html: string },
      { attributes: string; html: string },
      { attributes: string; html: string },
    ]
    expect(only.attributes).toContain(' uid="i0"')
    expect(only.html).toContain('<p id="only-fallback">Only waiting</p>')
    expect(slow.attributes).toContain(' uid="i1"')
    expect(slow.attributes).toContain(' ssr=""')
    expect(slow.html).toContain('window.__jsaction_bootstrap(document.currentScript.parentElement,"i1",["click"],[]);')
    expect(fast.attributes).toContain(' persist="fast"')
    expect(fast.html).toContain(">Fast 0</button>")
    expect(body).not.toMatch(/<hamur-island[^>]*\buid=/)
  }, 60_000)

  test("on a hash document each island pushes the hashes of the scripts it writes, as the page holds them", async () => {
    const scriptHashes: string[] = []
    const { islands, head } = await islandPage(scriptHashes)
    const scripts = [head, ...islands.map(({ html }) => html)].flatMap((html) =>
      [...html.matchAll(EXECUTED)].map(([, text]) => text!),
    )
    expect(scripts).toHaveLength(3)
    expect([...scriptHashes].sort()).toEqual((await Promise.all(scripts.map((text) => cspHash(text)))).sort())
  }, 60_000)

  test("an island the page renders later but shows first still finds the contract, which the head holds before every replay script", async () => {
    const { body, islands, head } = await islandPage(undefined, undefined, "islands-late")
    expect(islands).toHaveLength(2)
    const [late, plain] = islands as [(typeof islands)[0], (typeof islands)[0]]
    expect(late.html).toContain(">Late 0</button>")
    expect(late.attributes).toContain(' uid="i1"')
    expect(plain.html).toContain(">Plain 0</button>")
    expect(plain.attributes).toContain(' uid="i0"')
    expect(head).toContain('<script id="ng-event-dispatch-contract">')
    expect(body).not.toContain("ng-event-dispatch-contract")
    expect(late.html).toContain('window.__jsaction_bootstrap(document.currentScript.parentElement,"i1",["click"],[]);')
    expect(plain.html).toContain('window.__jsaction_bootstrap(document.currentScript.parentElement,"i0",["click"],[]);')
  }, 60_000)
})

const APP_FILES: Record<string, string> = {
  "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "angular" }))\n`,
  "app/error.ts": `import { Component, input } from "@angular/core"
import type { ErrorPageProps } from "hamur/app"

@Component({ template: \`<main><h1>App error page</h1><p>{{ error().status }} {{ error().message }}</p></main>\` })
export default class ErrorPage {
  readonly error = input.required<ErrorPageProps>()
  readonly clearError = input<() => void>()
}
`,
  "app/pages/index.ts": `import { Component } from "@angular/core"

@Component({ template: \`<h1>Home</h1>\` })
export default class Home {}
`,
  "app/pages/redirect.ts": `import { Component } from "@angular/core"
import { redirect } from "hamur/app"

@Component({ template: \`<h1>Redirect</h1>\` })
export default class Redirect {
  constructor() {
    throw redirect("/")
  }
}
`,
  "app/pages/missing.ts": `import { Component } from "@angular/core"
import { notFound } from "hamur/app"

@Component({ template: \`<h1>Missing</h1>\` })
export default class Missing {
  constructor() {
    notFound()
  }
}
`,
  "app/pages/boom.ts": `import { Component } from "@angular/core"

@Component({ template: \`<h1>Boom</h1>\` })
export default class Boom {
  constructor() {
    throw Object.assign(new Error("k35-secret"), { data: { secret: "k35-data" } })
  }
}
`,
}

describe("a built app answers a page's throw", () => {
  let root: string
  let served: ServedOutput

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), "hamur-angular-errors-"))
    for (const [file, text] of Object.entries(APP_FILES)) {
      await mkdir(dirname(join(root, file)), { recursive: true })
      await writeFile(join(root, file), text)
    }
    await linkPackages(root)
    await build(await createContext({ rootDir: root }))
    served = await serveOutput(root, "bun")
  }, 180_000)

  afterAll(async () => {
    await served?.stop()
    await rm(root, { recursive: true, force: true })
  })

  const get = (path: string) =>
    fetch(new URL(path, served.origin), { headers: { accept: "text/html" }, redirect: "manual" })

  test("a redirect thrown in a page's constructor answers 302", async () => {
    const response = await get("/redirect")
    expect(response.status).toBe(302)
    expect(response.headers.get("location")).toBe("/")
  })

  test("notFound() answers 404 with the app's error page", async () => {
    const response = await get("/missing")
    expect(response.status).toBe(404)
    expect(await response.text()).toMatch(/App error page<\/h1>\s*<p[^>]*>404 /)
  })

  test("any other throw answers 500 with no message, stack or data in the HTML", async () => {
    const response = await get("/boom")
    expect(response.status).toBe(500)
    const html = await response.text()
    expect(html).toMatch(/App error page<\/h1>\s*<p[^>]*>500 /)
    expect(html).not.toContain("k35-secret")
    expect(html).not.toContain("k35-data")
    expect(html).not.toMatch(/at Boom|boom\.ts/)
  })
})

const about = () => route({ name: "about", path: "/about", fullPath: "/about" })
const tagOf = (html: string, id: string) => html.match(new RegExp(`<a\\b[^>]*\\bid="${id}"[^>]*>`))?.[0] ?? ""

describe("Link", () => {
  const render_ = async () => bodyOf([{ id: "link", component: await page("pages/link") }], { route: about() })

  test("a link to the page on screen writes href, the prefetch mode, the active classes and aria-current", async () => {
    const tag = tagOf(await render_(), "plain")
    expect(tag).toContain('href="/about"')
    expect(tag).toContain('data-hamur-prefetch="hover visible tap"')
    expect(tag).toMatch(/class="[^"]*\brouter-link-active\b[^"]*"/)
    expect(tag).toMatch(/class="[^"]*\brouter-link-exact-active\b[^"]*"/)
    expect(tag).toContain('aria-current="page"')
  })

  test("a link to another page writes no class and no aria-current", async () => {
    const tag = tagOf(await render_(), "home")
    expect(tag).toContain('href="/"')
    expect(tag).not.toMatch(/router-link|aria-current/)
  })

  test("the inputs write the data-hamur attributes", async () => {
    const tag = tagOf(await render_(), "options")
    expect(tag).toContain('data-hamur-prefetch="none"')
    expect(tag).toContain("data-hamur-replace")
    expect(tag).toContain('data-hamur-pending-class="busy"')
    expect(tag).toContain('data-hamur-prefetched-class="seen"')
    expect(tag).toContain('data-hamur-prefetch-delay="200"')
    expect(tag).toContain('data-hamur-scroll="false"')
    expect(tag).toContain("data-hamur-keepfocus")
    expect(tag).toMatch(/ class="[^"]*\bon\b/)
    expect(tag).toMatch(/ class="[^"]*\bexact\b/)
    expect(tag).not.toContain("router-link-active")
  })

  test("a rel and an aria-current written on the element stay", async () => {
    const tag = tagOf(await render_(), "given")
    expect(tag).toContain('rel="nofollow"')
    expect(tag).toContain('aria-current="step"')
  })

  test("a target _blank or another origin gets rel noopener noreferrer, external adds rel external and no prefetch", async () => {
    const html = await render_()
    expect(tagOf(html, "away")).toContain('rel="noopener noreferrer"')
    expect(tagOf(html, "away")).toContain('href="https://example.test/x"')
    expect(tagOf(html, "external")).toContain('rel="external"')
    expect(tagOf(html, "external")).toContain('data-hamur-prefetch="false"')
    expect(tagOf(html, "until")).toContain('data-hamur-prefetch="visible"')
  })

  test("query writes the updater's result into the href and marks the link for trimming", async () => {
    const tag = tagOf(await render_(), "query")
    expect(tag).toContain('href="/posts?page=2"')
    expect(tag).toContain("data-hamur-trim")
  })

  test("state and the beforeNavigate output are kept for the anchor", async () => {
    const { seen } = (await import("../test/app/pages/link-events.ts")) as {
      seen: { state?: unknown; before?: (nav: never) => void; plain?: unknown; outputs: unknown[] }
    }
    await bodyOf([{ id: "events", component: await page("pages/link-events") }], { route: about() })
    expect(seen.state).toEqual({ from: "page" })
    expect(seen.outputs).toHaveLength(1)
    expect(seen.plain).toBeUndefined()
  })
})

describe("Outlet", () => {
  const slotted = async (outlets: Record<string, RenderTree>) => [
    { id: "slots", component: await page("pages/slots"), outlets },
    { id: "index", component: Home },
  ]
  const aside = async (): Promise<RenderTree> => ({
    components: [{ id: "slot-content", component: await page("pages/slot-content") }],
  })

  test("name renders the chain of that slot, with the outlet's context and the page's route, and the unnamed outlet the next level", async () => {
    const body = await bodyOf(await slotted({ aside: await aside() }), { route: about() })
    expect(body).toMatch(/<aside[^>]*>[\s\S]*Slot: from the page at \/about[\s\S]*<\/aside>/)
    expect(body).toContain("<h1")
  })

  test("a slot of an intercepting chain reads the intercepted route", async () => {
    const intercepted = { ...(await aside()), route: route({ name: "photo", path: "/photo/1", fullPath: "/photo/1" }) }
    const body = await bodyOf(await slotted({ aside: intercepted }), { route: about() })
    expect(body).toContain("Slot: from the page at /photo/1")
  })

  test('name with no slot renders nothing and logs in dev Outlet name "x" has no slot in <route>', async () => {
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    mode.dev = true
    try {
      const body = await bodyOf(await slotted({}), { route: about() })
      expect(body).not.toContain("Slot:")
      expect(warn).toHaveBeenCalledWith('Outlet name "missing" has no slot in slots')
      expect(warn).toHaveBeenCalledWith('Outlet name "aside" has no slot in slots')
    } finally {
      mode.dev = false
      warn.mockRestore()
    }
  })
})

describe("Navigate", () => {
  test("on the server it throws the redirect navigateTo throws", async () => {
    const error = await failure("navigate")
    expect(isRedirect(error)).toBe(true)
    expect(error).toMatchObject({ to: "/to" })
  })
})

describe("the routing inject functions", () => {
  const entries = (): RenderEntry[] => [
    { id: "layout:default", component: Layout },
    { id: "routing", component: Home },
  ]

  const setup = (overrides: Partial<ResolvedRoute> = {}, navigator?: unknown, level = 0, components = entries()) => {
    const app = makeApp()
    const state = createState({
      app,
      route: route(overrides),
      tree: { components },
      payload: { reads: { routing: { value: 1 } } },
      baseURL: "/",
      href: (to) => withBase(to as string, "/"),
      navigator,
    })
    const injector = Injector.create({
      providers: [{ provide: HAMUR_LEVEL, useValue: level }, ...hamurProviders(app, state, () => {})],
    }) as InjectorType & { destroy(): void }
    return { state, injector, app, run: <T>(fn: () => T) => runInInjectionContext(injector, fn) }
  }

  test("outside an injection context each one throws NG0203 naming it", () => {
    const all = { ...routing, injectLink: linking.injectLink, injectLinkStatus: linking.injectLinkStatus }
    expect(Object.keys(all).length).toBeGreaterThan(19)
    for (const [name, fn] of Object.entries(all))
      expect(() => (fn as () => unknown)(), name).toThrow(
        `NG0203: ${name}() can only be used within an injection context`,
      )
  })

  test("injectRoute, injectRouter and injectNavigation throw NG0203", () => {
    expect(() => routing.injectRoute()).toThrow("NG0203: injectRoute() can only be used within an injection context")
    expect(() => routing.injectRouter()).toThrow("NG0203: injectRouter() can only be used within an injection context")
    expect(() => routing.injectNavigation()).toThrow(
      "NG0203: injectNavigation() can only be used within an injection context",
    )
  })

  test("inside an injection context but outside a Hamur app they throw", async () => {
    const bare = Injector.create({ providers: [] })
    expect(() => runInInjectionContext(bare, () => routing.injectRoute())).toThrow(
      "HAMUR_E4610 injectRoute() must be used inside a Hamur app",
    )
  })

  test("injectRoute is one signal that changes on every navigation", () => {
    const { state, run } = setup({ path: "/a", fullPath: "/a" })
    const current = run(() => routing.injectRoute())
    expect(current().path).toBe("/a")
    const first = current()
    state.write({ app: makeApp(), route: route({ path: "/b", fullPath: "/b" }), tree: state.tree(), payload: {} })
    expect(current().path).toBe("/b")
    expect(current()).not.toBe(first)
    state.write({ app: makeApp(), route: route({ path: "/b", fullPath: "/b" }), tree: state.tree(), payload: {} })
    expect(current()).not.toBe(first)
  })

  test("injectRouter and injectNavigation read the navigator", () => {
    const listeners = new Set<() => void>()
    let navigation = { state: "idle", pending: false }
    const navigator = {
      get: () => navigation,
      subscribe: (listener: () => void) => (listeners.add(listener), () => listeners.delete(listener)),
      navigate: async () => {},
    }
    const { run } = setup({}, navigator)
    const router = run(() => routing.injectRouter())
    expect(typeof router.navigate).toBe("function")
    const state = run(() => routing.injectNavigation())
    expect(state().state).toBe("idle")
    navigation = { state: "loading", pending: false }
    for (const listener of listeners) listener()
    expect(state().state).toBe("loading")
  })

  test("reading pending of injectNavigation() counts as a read on the navigator's state; reading state or a link's pending does not", () => {
    const seen = { read: false }
    const navigation = Object.defineProperty({ state: "loading", to: "/about" }, "pending", {
      enumerable: true,
      get() {
        seen.read = true
        return true
      },
    })
    const { run } = setup({ path: "/about", fullPath: "/about" }, { get: () => navigation, subscribe: () => () => {} })
    const state = run(() => routing.injectNavigation())
    expect(state().state).toBe("loading")
    expect(run(() => linking.injectLink("/about"))().pending).toBe(true)
    expect(seen.read).toBe(false)
    expect(state().pending).toBe(true)
    expect(seen.read).toBe(true)
  })

  test("injectLink gives a LinkSlot whose pending follows the navigation; injectLinkStatus is false outside a Link", () => {
    const navigator = {
      get: () => ({ state: "loading", pending: true, to: "/about" }),
      subscribe: () => () => {},
    }
    const { run } = setup({ path: "/about", fullPath: "/about" }, navigator)
    const slot = run(() => linking.injectLink("/about"))()
    expect(slot).toMatchObject({ href: "/about", active: true, exact: true, pending: true })
    expect(slot.attrs["aria-current"]).toBe("page")
    expect(run(() => linking.injectLink("/other"))().pending).toBe(false)
    expect(run(() => linking.injectLinkStatus()).pending()).toBe(false)
  })

  test("the layout, segments, matches, route data, resolved path and outlet context follow the state", () => {
    const { run, state } = setup({
      path: "/blog/hello",
      fullPath: "/blog/hello",
      matched: [{ name: "routing", path: "/blog/hello", meta: {} }],
    })
    expect(run(() => routing.injectLayout())()).toEqual({ name: "default", props: {} })
    expect(run(() => routing.injectLayoutSegments())()).toEqual(["blog", "hello"])
    expect(run(() => routing.injectLayoutSegment())()).toBe("blog")
    expect(run(() => routing.injectMatches())().map((match) => [match.name, match.data])).toEqual([
      ["routing", { value: 1 }],
    ])
    expect(run(() => routing.injectResolvedPath("../up"))()).toBe("/up")
    expect(run(() => routing.injectOutletContext())()).toBeUndefined()
    expect(state.router.currentRoute.path).toBe("/blog/hello")
  })

  test("with a slot name they are those of the path that slot matched, and none for its default or an unknown name", () => {
    const slots = {
      team: {
        components: [],
        match: {
          path: "/blog/hello",
          params: { slug: "hello" },
          matched: [
            { name: "blog", path: "/blog" },
            { name: "blog@team-slug", path: "/blog/:slug" },
          ],
        },
      },
      modal: {
        components: [],
        route: route({ path: "/photo/7", matched: [{ name: "blog@modal-photo-id", path: "/photo/:id", meta: {} }] }),
      },
      fallback: { components: [] },
    }
    const { run } = setup({ path: "/blog/other", matched: [{ name: "blog", path: "/blog", meta: {} }] }, undefined, 0, [
      { id: "blog", component: Home, outlets: slots },
    ])
    const of = (slot: string) => [
      run(() => routing.injectLayoutSegment(slot))(),
      run(() => routing.injectLayoutSegments(slot))(),
    ]
    expect(of("team")).toEqual(["hello", ["hello"]])
    expect(of("modal")).toEqual(["photo", ["photo", "7"]])
    expect(of("fallback")).toEqual([null, []])
    expect(of("nope")).toEqual([null, []])
  })

  test("injectMarkdownPage is the markdownPage of the page entry, undefined for a page that is not Markdown", () => {
    const markdownPage = {
      frontmatter: { title: "Intro" },
      headings: [{ depth: 2, id: "first", text: "First" }],
      toc: [{ id: "first", text: "First", depth: 2, children: [] }],
    }
    const markdown = setup({}, undefined, 0, [
      { id: "layout:default", component: Layout },
      { id: "routing", component: Home, markdownPage },
    ])
    expect(markdown.run(() => routing.injectMarkdownPage())()).toBe(markdownPage)
    expect(setup().run(() => routing.injectMarkdownPage())()).toBeUndefined()
  })

  test("a page reads them all in a render", async () => {
    const body = await bodyOf(
      [
        { id: "layout:default", component: Layout },
        { id: "routing", component: await page("pages/routing") },
      ],
      {
        route: route({
          name: "routing",
          path: "/blog/hello",
          fullPath: "/blog/hello",
          matched: [{ name: "routing", path: "/blog", meta: {} }],
        }),
        payload: { reads: { routing: { value: "d" } } },
      },
    )
    expect(body).toContain("Path: /blog/hello")
    expect(body).toContain("Segment: hello")
    expect(body).toContain("Segments: hello")
    expect(body).toContain("Resolved: /blog/child")
    expect(body).toContain('Matches: routing={"value":"d"}')
    expect(body).toContain("Layout: default")
    expect(body).toContain("Navigation: idle")
    expect(body).toContain("Slot: /about false false false")
    expect(body).toMatch(/href="\/about"[^>]*>[\s\S]*?<hamur-status[^>]*>[\s\S]*?Status: false/)
  })
})

describe("registrations end with the component", () => {
  const live = {
    hooks: new Set<unknown>(),
    blockers: new Set<unknown>(),
    guards: new Map<unknown, string | undefined>(),
  }
  const target = {
    currentRoute: route(),
    onBeforeNavigate: (fn: unknown) => (live.hooks.add(fn), () => live.hooks.delete(fn)),
    onNavigate: (fn: unknown) => (live.hooks.add(fn), () => live.hooks.delete(fn)),
    onAfterNavigate: (fn: unknown) => (live.hooks.add(fn), () => live.hooks.delete(fn)),
    block: (fn: unknown) => (live.blockers.add(fn), () => live.blockers.delete(fn)),
    routeGuard: (_kind: unknown, entry: string | undefined, fn: unknown) => (
      live.guards.set(fn, entry),
      () => live.guards.delete(fn)
    ),
  }

  beforeAll(() => setNavigationHookTarget(target as never))
  afterAll(() => setNavigationHookTarget(undefined))

  test("the navigation hooks, onBeforeRouteLeave, onBeforeRouteUpdate, injectBlocker and injectPreventNavigate unregister on destroy", async () => {
    const { probe } = (await import("../test/app/pages/registrations.ts")) as {
      probe: { calls: string[]; during?: unknown; read?: () => unknown; run?: () => void }
    }
    const sizes = () => ({ hooks: live.hooks.size, blockers: live.blockers.size, guards: [...live.guards.values()] })
    probe.read = sizes
    probe.run = () => {
      for (const fn of [...live.hooks, ...live.blockers, ...live.guards.keys()]) (fn as () => unknown)()
    }
    await bodyOf([{ id: "page", component: await page("pages/registrations") }])
    expect(probe.during).toEqual({ hooks: 4, blockers: 2, guards: ["page", "page"] })
    expect([...new Set(probe.calls)].toSorted()).toEqual([
      "after",
      "before",
      "blocker",
      "leave",
      "navigate",
      "prevent",
      "update",
    ])
    expect(sizes()).toEqual({ hooks: 0, blockers: 0, guards: [] })
    probe.calls.length = 0
    probe.run()
    expect(probe.calls).toEqual([])
  })
})

describe("data, state, cookies, request and response", () => {
  const injected = async () => {
    const request = new Request("http://example.test/p?x=1", { headers: { "accept-language": "tr", cookie: "c=1" } })
    const event = {
      request,
      url: new URL(request.url),
      response: { status: 200, statusText: undefined as string | undefined, headers: new Headers() },
    }
    const app = createAppContext({
      state: createAppState(),
      asyncData: createAsyncData({ ssr: true }),
      config: { public: { site: "Test" } } as AppContext["config"],
      head: createHead(),
      cookies: createDocumentCookieJar({ cookie: "theme=dark" }),
      fetch: (async (url: string) => ({ echo: url })) as never,
    })
    ;(app as { event?: unknown }).event = event
    const body = await bodyOf(
      [{ id: "injects", component: await page("pages/injects"), reads: { n: { code: true } } }],
      {
        app,
        payload: { reads: { injects: { n: 7 } } },
      },
    )
    return { app, event, body }
  }

  test("outside an injection context each one throws NG0203 naming it", () => {
    const all = { ...dataApi, ...headApi, ...stateApi, ...requestApi }
    expect(Object.keys(all)).toEqual(
      expect.arrayContaining(["injectAsyncData", "injectLazyFetch", "injectHead", "injectState", "setResponseStatus"]),
    )
    for (const [name, fn] of Object.entries(all))
      if (typeof fn === "function" && /^(inject|on|set|clear|call)[A-Z]/.test(name))
        expect(() => (fn as () => unknown)(), name).toThrow(
          `NG0203: ${name}() can only be used within an injection context`,
        )
  })

  test("injectData(reads) reads the data of the entry that holds the component", async () => {
    expect((await injected()).body).toContain("Data: 7")
  })

  test("injectAsyncData, injectLazyAsyncData and injectFetch hold the render, so the server HTML and the payload hold their data; server: false stays idle", async () => {
    const { app, body } = await injected()
    expect(body).toContain("Async: resolved async-value false")
    expect(body).toContain("Lazy: resolved lazy-value")
    expect(body).toContain("Fetch: /api/echo")
    expect(body).toContain("Client: idle false")
    expect(body).toMatch(/Failed: error .* false/)
    expect(Object.keys(app.asyncData.dump()).toSorted()).toEqual([
      "$fetch:GET:/api/echo",
      "injects:async",
      "injects:failed",
      "injects:lazy",
    ])
    expect(app.asyncData.hasDeferred()).toBe(true)
  })

  test("injectNuxtData reads the entry another component made", async () => {
    expect((await injected()).body).toContain("Entry: async-value")
  })

  test("injectState is in the store and the first render; a write reaches the store", async () => {
    const { app, body } = await injected()
    expect(body).toContain("State: server!")
    expect(body).toContain("server!")
    expect(app.state.get("greeting")).toBe("server!")
  })

  test("injectCookie reads the cookie, injectRuntimeConfig the public config and the request functions the request", async () => {
    const { body } = await injected()
    expect(body).toContain("Cookie: dark")
    expect(body).toContain("Config: Test")
    expect(body).toContain("Request: example.test tr cookie server!")
  })

  test("setResponseStatus and injectResponseHeader write event.response", async () => {
    const { body, event } = await injected()
    expect(body).toContain("Header: 1")
    expect([event.response.status, event.response.statusText, event.response.headers.get("x-a")]).toEqual([
      404,
      "Gone",
      "1",
    ])
  })
})

describe("head", () => {
  const withHead = () => {
    const head = createHead()
    const app = createAppContext({
      state: createAppState(),
      config: { public: {} } as AppContext["config"],
      head,
    })
    return { head, app }
  }

  test("injectHead, injectSeoMeta, injectHeadSafe, injectServerHead and injectServerSeoMeta write the head; a function follows its signals", async () => {
    const { head, app } = withHead()
    const { title } = (await import("../test/app/pages/head.ts")) as { title: { set(value: string): void } }
    title.set("first")
    await bodyOf([{ id: "head", component: await page("pages/head") }], { app, head })
    const text = head.render().head.join("")
    expect(text).toContain("<title>second</title>")
    expect(text).toMatch(/name="page"[^>]*content="second"|content="second"[^>]*name="page"/)
    expect(text).toContain('content="seo"')
    expect(text).toContain('name="safe"')
    expect(text).toContain('name="server"')
    expect(text).toContain('content="og second"')
  })

  test("in the browser an entry is removed with its component and injectServerHead writes nothing", async () => {
    const { head, app } = withHead()
    const apply = spyOn(head, "apply").mockImplementation(() => {})
    const { probe } = (await import("../test/app/pages/head-browser.ts")) as {
      probe: { during?: unknown; read?: () => unknown }
    }
    probe.read = () => head.render().head.join("")
    await bodyOf([{ id: "head", component: await page("pages/head-browser") }], { app, head })
    expect(probe.during).toContain("<title>Browser</title>")
    expect(probe.during).not.toContain('name="server"')
    expect(head.render().head.join("")).not.toContain("Browser")
    expect(apply).toHaveBeenCalled()
    apply.mockRestore()
  })
})

describe("route boundaries, @boundary, not-found and pending entries", () => {
  const covered = async (): Promise<NonNullable<RenderEntry["boundary"]>> => ({
    error: await page("pages/caught"),
    notFound: await page("pages/caught"),
  })

  test("a page whose constructor throws is replaced in its own place by the route boundary, with injectError() and the inputs", async () => {
    const body = await bodyOf([
      { id: "layout:default", component: Layout },
      { id: "boom", component: await page("pages/boom"), boundary: await covered() },
    ])
    expect(body).toMatch(/<header[^>]*>Layout<\/header>[\s\S]*Route error 500/)
    expect(body).toContain("Message: k35-secret")
    expect(body).toContain("Input: 500 k35-secret")
    expect(body).not.toContain("<h1>Boom</h1>")
  })

  test("a page whose template throws is replaced by the route boundary too", async () => {
    const body = await bodyOf([
      { id: "layout:default", component: Layout },
      { id: "template-throw", component: await page("pages/template-throw"), boundary: await covered() },
    ])
    expect(body).toMatch(/<header[^>]*>Layout<\/header>[\s\S]*Route error 500/)
    expect(body).toContain("Message: template threw")
  })

  test("notFound() in a covered page shows the not-found component with the 404", async () => {
    const body = await bodyOf([{ id: "missing", component: await page("pages/missing"), boundary: await covered() }])
    expect(body).toContain("Route error 404")
  })

  test("a level whose boundary is absent, a redirect and a fatal error reach the render as they do without one", async () => {
    const redirected = await render(
      context([{ id: "redirect", component: await page("pages/redirect"), boundary: await covered() }]),
    ).catch((error: unknown) => error)
    expect(isRedirect(redirected)).toBe(true)
    const fatal = await render(
      context([{ id: "fatal", component: await page("pages/fatal"), boundary: await covered() }]),
    ).catch((error: unknown) => error)
    expect((fatal as Error).message).toBe("fatal boom")
    const bare = await render(context([{ id: "boom", component: await page("pages/boom"), boundary: {} }])).catch(
      (error: unknown) => error,
    )
    expect((bare as Error).message).toBe("k35-secret")
  })

  test("a level below that has no boundary of its own throws up to the boundary of the level above", async () => {
    const body = await bodyOf([
      { id: "layout:default", component: Layout },
      { id: "parent", component: await page("pages/parent"), boundary: await covered() },
      { id: "boom", component: await page("pages/boom") },
    ])
    expect(body).toMatch(/<header[^>]*>Layout<\/header>[\s\S]*Route error 500/)
    expect(body).not.toContain("Parent nav")
  })

  test("an entry the core marks caught renders with injectError() and no routeBoundary call", async () => {
    const error = { status: 500, statusText: "Internal Server Error", message: "load broke", url: "/x" }
    const body = await bodyOf([
      { id: "layout:default", component: Layout },
      {
        id: "dash:error",
        component: await page("pages/caught"),
        props: { error, clearError: () => {} },
        caught: "error",
      },
    ])
    expect(body).toContain("Route error 500")
    expect(body).toContain("Message: load broke")
  })

  test("a route boundary that throws itself is not caught by a boundary above and fails the render", async () => {
    const error = await render(
      context([
        { id: "layout:default", component: Layout },
        {
          id: "boom",
          component: await page("pages/boom"),
          boundary: { error: await page("pages/boom") },
        },
      ]),
    ).catch((thrown: unknown) => thrown)
    expect((error as Error).message).toBe("k35-secret")
  })

  test("injectError() is null outside a boundary and throws NG0203 outside an injection context", async () => {
    const app = makeApp()
    const state = createState({
      app,
      route: route(),
      tree: { components: [] },
      payload: {},
      baseURL: "/",
      href: (to) => withBase(to as string, "/"),
    })
    const injector = Injector.create({ providers: hamurProviders(app, state, () => {}) })
    expect(runInInjectionContext(injector, () => errorApi.injectError())()).toBeNull()
    expect(() => errorApi.injectError()).toThrow("NG0203: injectError() can only be used within an injection context")
    const bare = Injector.create({ providers: [] })
    expect(() => runInInjectionContext(bare, () => errorApi.injectError())).toThrow(
      "HAMUR_E4610 injectError() must be used inside a Hamur app",
    )
  })

  test("injectError() follows the app's error store on the error page alone, and the tree on any other page", async () => {
    const last = { status: 500, message: "last", url: "/" }
    const missing = { status: 404, message: "missing", url: "/" }
    const app = Object.assign(makeApp(), { error: { get: () => last, subscribe: () => () => {} } }) as never
    const source = (tree: object) =>
      ({ app, route: route(), tree, payload: {}, baseURL: "/", href: (to: string) => withBase(to, "/") }) as never
    const read = (state: ReturnType<typeof createState>) =>
      runInInjectionContext(Injector.create({ providers: hamurProviders(app, state, () => {}) }), () =>
        errorApi.injectError(),
      )
    const page = createState(source({ components: [] }))
    const error = read(page)
    expect(error()).toBeNull()
    page.write(source({ components: [{ id: ":not-found", caught: "not-found", props: { error: missing } }] }))
    expect(error()).toEqual(missing)
    page.write(source({ components: [] }))
    expect(error()).toBeNull()
    expect(read(createState(source({ components: [], error: new Error("last") })))()).toEqual(last)
  })

  test("@boundary renders its @error block with the error, and the render goes on", async () => {
    const body = await bodyOf([{ id: "boundary", component: await page("pages/boundary") }])
    expect(body).toContain("Boundary</h1>")
    expect(body).toContain("Caught: kaboom")
    expect(body).not.toContain("Thrower")
  })

  test("an @boundary in a layout catches the throw of the page its outlet renders", async () => {
    const body = await bodyOf([
      { id: "layout:guarded", component: await page("layouts/guarded") },
      { id: "boom", component: await page("pages/boom") },
    ])
    expect(body).toMatch(/<header[^>]*>Guarded layout<\/header>/)
    expect(body).toContain("Layout caught: k35-secret")
  })

  test("pending and not-found entries render like any entry, below the levels that stay", async () => {
    const pending = await bodyOf([
      { id: "layout:default", component: Layout },
      { id: "slow:pending", component: await page("pages/pending"), pending: true },
    ])
    expect(pending).toMatch(/<header[^>]*>Layout<\/header>[\s\S]*Pending page/)
    const error = { status: 404, statusText: "Not Found", message: "Page not found", url: "/x" }
    const notFoundBody = await bodyOf([
      { id: "layout:default", component: Layout },
      {
        id: ":not-found",
        component: await page("pages/caught"),
        props: { error, clearError: () => {} },
        caught: "not-found",
      },
    ])
    expect(notFoundBody).toContain("Route error 404")
  })

  describe("an error an @boundary catches on the server", () => {
    const run = async (kind: "secret" | "redirect" | "not-found" | "fatal", maskError?: AppContext["maskError"]) => {
      const { thrown } = (await import("../test/app/pages/thrower-kind.ts")) as { thrown: { kind: string } }
      thrown.kind = kind
      const app = makeApp()
      if (maskError) app.maskError = maskError
      const reported: unknown[] = []
      app.hooks!.hook("app:error", (error, info) => void reported.push([error.status, error.message, info.source]))
      const result = await render(
        context([{ id: "boundary-kind", component: await page("pages/boundary-kind") }], { app }),
      )
        .then((answer) => ({ body: answer.body as string, error: undefined as unknown }))
        .catch((error: unknown) => ({ body: "", error }))
      return { ...result, reported }
    }
    const mask = (error: unknown) =>
      isHamurError(error) ? error : createError({ status: 500, message: "Internal Server Error", cause: error })

    test("a redirect is not caught: the render fails with it", async () => {
      const { error, reported } = await run("redirect")
      expect(isRedirect(error)).toBe(true)
      expect(reported).toEqual([])
    })

    test("a fatal error is not caught: the render fails with it", async () => {
      const { error } = await run("fatal")
      expect((error as Error).message).toBe("fatal in boundary")
    })

    test("notFound() shows its 404 in the @error block and is reported once to app:error", async () => {
      const { body, reported } = await run("not-found", mask)
      expect(body).toMatch(/Caught: [^<]*404/)
      expect(reported).toEqual([[404, expect.any(String), "render"]])
    })

    test("in production the message and the data of an error the app did not create are not in the HTML, and the masked error is reported", async () => {
      const { body, reported } = await run("secret", mask)
      expect(body).toContain("Caught: Internal Server Error 500")
      expect(body).not.toContain("db password")
      expect(body).not.toContain("s3cret")
      expect(reported).toEqual([[500, "Internal Server Error", "render"]])
    })
  })
})

describe("forms and handler calls", () => {
  const formTag = (body: string, id: string) => body.match(new RegExp(`<form\\b[^>]*\\bid="${id}"[^>]*>`))?.[0] ?? ""
  const formBody = async (payload: RenderContext["payload"] = {}) =>
    bodyOf([{ id: "form", component: await page("pages/form") }], { payload })

  test("Form writes <form method action data-hamur-form>: a handler posts to the page with _fn, a path or the page is a GET", async () => {
    const body = await formBody()
    const fn = formTag(body, "fn")
    expect(fn).toContain('method="post"')
    expect(fn).toContain('action="/?_fn=f0rm"')
    expect(fn).toContain('data-hamur-form=""')
    expect(formTag(body, "instance")).toContain('action="/?_fn=f0rm:row%201"')
    const own = formTag(body, "page")
    for (const attribute of [
      'method="get"',
      'action="/"',
      'enctype="multipart/form-data"',
      'data-hamur-replace=""',
      'data-hamur-reset=""',
      'data-hamur-reload=""',
      'data-hamur-restore="false"',
      'data-hamur-refresh="false"',
      'data-hamur-scroll="false"',
      'data-hamur-keepfocus=""',
      'data-hamur-view-transition="slide"',
    ])
      expect(own).toContain(attribute)
    const search = formTag(body, "search")
    expect(search).toContain('method="get"')
    expect(search).toContain('action="/search"')
    expect(search).not.toMatch(/data-hamur-(?:replace|reset|reload|restore|refresh|scroll|keepfocus|view-transition)/)
  })

  test("with no run the signals are idle: injectAction, injectForm, injectFormStatus inside and outside the Form, injectOptimistic and injectSyncedState", async () => {
    const body = await formBody()
    for (const line of [
      "Pending: false",
      "Last: none",
      "Failure: none",
      "Result: none",
      "Form runs: false false",
      "Optimistic: 1",
      "Outside: false",
      "Synced: 3",
      "Form pending: false",
      "Form action: none",
    ])
      expect(body).toContain(line)
  })

  test("a no-JS post's handlerState for the handler seeds injectAction and injectForm; a failure shows in failure()", async () => {
    const saved = await formBody({ handlerState: { id: "f0rm", value: "saved x" } })
    expect(saved).toContain("Last: saved x")
    expect(saved).toContain("Result: saved x")
    expect(saved).toContain("Failure: none")
    const failed = await formBody({
      handlerState: { id: "f0rm", failure: { status: 422, data: { error: "Title is required" } } },
    })
    expect(failed).toContain("Failure: 422 Title is required")
    expect(failed).toContain("Last: none")
    const other = await formBody({ handlerState: { id: "other", value: "x" } })
    expect(other).toContain("Last: none")
  })

  test("in the browser a handler set after the first render is enhanced, and a swapped handler is the one a submission calls", async () => {
    const { probe } = (await import("../test/app/pages/form-swap.ts")) as {
      probe: { calls: string[]; steps: Array<{ action: string | null; call: boolean }> }
    }
    await bodyOf([{ id: "form-swap", component: await page("pages/form-swap") }])
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(probe.steps).toEqual([
      { action: "/search", call: false },
      { action: "/?_fn=create", call: true },
      { action: "/?_fn=update", call: true },
    ])
    expect(probe.calls).toEqual(["update"])
  })

  test("a string action with method post throws the core's coded error", async () => {
    const error = await failure("form-post")
    expect(error).toMatchObject({ code: "HAMUR_E3067" })
    expect((error as Error).message).toContain(
      'Form posts through a POST handler in action={fn}, not method "post" without a handler',
    )
  })

  test("with FormsModule in the component's imports a form with ngNoForm is not Angular's NgForm, one without it is", async () => {
    const body = await bodyOf([{ id: "forms-module", component: await page("pages/forms-module") }])
    expect(formTag(body, "hamur")).toContain("data-hamur-form")
    expect(formTag(body, "hamur")).not.toContain("novalidate")
    expect(formTag(body, "angular")).toContain("novalidate")
    expect(body).toMatch(/id="hamur"[\s\S]*NgForm: none[\s\S]*id="angular"[\s\S]*NgForm: taken/)
  })

  const setup = () => {
    const app = makeApp()
    const refreshed: unknown[][] = []
    const navigator = {
      get: () => ({ state: "idle", pending: false }),
      subscribe: () => () => {},
      refresh: async (...args: unknown[]) => void refreshed.push(args),
    }
    const state = createState({
      app,
      route: route(),
      tree: { components: [] },
      payload: {},
      baseURL: "/",
      href: (to) => withBase(to as string, "/"),
      navigator,
    })
    const injector = Injector.create({ providers: hamurProviders(app, state, () => {}) }) as InjectorType & {
      destroy(): void
    }
    return { refreshed, injector, run: <T>(fn: () => T) => runInInjectionContext(injector, fn) }
  }

  test("injectAction runs the handler with signals that follow, refreshes after it, and injectOptimistic reduces over the running call", async () => {
    const { run, refreshed, injector } = setup()
    let release!: () => void
    const gate = new Promise<void>((resolve) => (release = resolve))
    const double = Object.assign(
      async (input: number) => {
        await gate
        return input * 2
      },
      {
        id: "double",
        method: "POST",
      },
    ) as unknown as Handler<number, number>
    const action = run(() => formApi.injectAction(double))
    const optimistic = run(() =>
      formApi.injectOptimistic(
        () => [1],
        (current: number[], pending: PendingRun[]) => [...current, ...pending.map((item) => item.input as number)],
      ),
    )
    expect([action.pending(), action.state()]).toEqual([false, undefined])
    const done = action.run(5)
    expect(action.pending()).toBe(true)
    expect(optimistic()).toEqual([1, 5])
    release()
    expect(await done).toBe(10)
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect([action.pending(), action.state(), action.error(), action.failure()]).toEqual([
      false,
      10,
      undefined,
      undefined,
    ])
    expect(optimistic()).toEqual([1])
    expect(refreshed).toEqual([[]])
    action.reset()
    expect(action.state()).toBeUndefined()
    injector.destroy()
  })

  test("injectFormStatus is idle outside a Form; injectPoll below 1000 ms throws the core's RangeError", () => {
    const { run } = setup()
    expect(run(() => formApi.injectFormStatus())()).toEqual({ pending: false, data: null, action: null })
    expect(() => run(() => requestApi.injectPoll(200))).toThrow(expect.objectContaining({ code: "HAMUR_E3044" }))
  })

  test("outside an injection context each one throws NG0203 naming it", () => {
    const all = {
      injectAction: formApi.injectAction,
      injectForm: formApi.injectForm,
      injectFormStatus: formApi.injectFormStatus,
      injectOptimistic: formApi.injectOptimistic,
      injectPoll: requestApi.injectPoll,
      injectSyncedState: stateApi.injectSyncedState,
      injectSnapshot: routing.injectSnapshot,
    }
    for (const [name, fn] of Object.entries(all))
      expect(() => (fn as () => unknown)(), name).toThrow(
        `NG0203: ${name}() can only be used within an injection context`,
      )
  })
})

describe("client parts", () => {
  const partsBody = async (overrides: Partial<RenderContext> = {}) =>
    bodyOf([{ id: "parts", component: await page("pages/client-parts") }], overrides)
  const tagOf = (body: string, id: string) => body.match(new RegExp(`<[a-z-]+\\b[^>]*\\bid="${id}"[^>]*>`))?.[0] ?? ""

  test("DevOnly renders its template only in a dev build", async () => {
    expect(await partsBody()).not.toContain("Dev only")
    mode.dev = true
    try {
      expect(await partsBody()).toContain("Dev only")
    } finally {
      mode.dev = false
    }
  })

  test("Time writes datetime, data-locale and data-time-zone and the formatted text; relative reads the render's clock", async () => {
    const body = await partsBody()
    const absolute = tagOf(body, "abs")
    expect(absolute).toContain('datetime="2024-03-15T14:30:00.000Z"')
    expect(absolute).toContain('data-locale="en"')
    expect(absolute).toContain('data-time-zone="America/New_York"')
    expect(body).toMatch(/<time[^>]*id="abs"[^>]*>Mar 15, 2024<\/time>/)
    expect(body).toMatch(/<time[^>]*id="rel"[^>]*>[^<]* ago<\/time>/)
  })

  test("injectDeferred waits on the server for a promise and shows its value or its error", async () => {
    const body = await partsBody()
    expect(body).toContain("Settled: late value")
    expect(body).not.toContain("Settled pending")
    expect(body).toContain("Known: 5")
    expect(body).toContain("Empty: false false")
    expect(body).toContain("Failed: deferred no")
  })

  test("injectHydrated is false on the server", async () => {
    expect(await partsBody()).toContain("Hydrated: false")
  })

  test("injectId gives <APP_ID>-<n> in creation order and the same ids in every render", async () => {
    const first = await partsBody()
    const second = await partsBody()
    for (const body of [first, second]) {
      expect(body).toMatch(/<label[^>]*\bfor="hamur-0"[^>]*>A<\/label>/)
      expect(body).toMatch(/<input[^>]*\bid="hamur-0"/)
      expect(body).toMatch(/<label[^>]*\bfor="hamur-1"[^>]*>B<\/label>/)
      expect(body).toMatch(/<input[^>]*\bid="hamur-1"/)
    }
  })

  test("onPrehydrate gives the id of the element the script runs on, and nothing without a request", async () => {
    expect(await partsBody()).not.toContain("data-hamur-p")
    const app = makeApp()
    Object.assign(app, { event: { request: new Request("http://localhost/") } })
    const body = await partsBody({ app })
    expect(body).toContain('data-hamur-p="p0"')
    const { prehydrateScripts } = await import("../../hamur/src/adapter/prehydrate.ts")
    expect(prehydrateScripts(app).get("p0")).toContain('document.querySelector("[data-hamur-p=p0]")')
  })

  test("transitionName is the style of a view transition name, and refuses what is no CSS identifier", async () => {
    const { transitionName } = await import("./client-parts.ts")
    expect(transitionName("fade")).toEqual({ "view-transition-name": "fade" })
    expect(() => transitionName("not valid")).toThrow(expect.objectContaining({ code: "HAMUR_E3073" }))
    expect(() => transitionName("none")).toThrow(expect.objectContaining({ code: "HAMUR_E3073" }))
  })

  test("outside an injection context each one throws NG0203 naming it", async () => {
    const parts = await import("./client-parts.ts")
    const times = await import("./indicators.ts")
    const all = {
      injectDeferred: parts.injectDeferred,
      injectHydrated: parts.injectHydrated,
      injectId: parts.injectId,
      onPrehydrate: parts.onPrehydrate,
      injectLoadingIndicator: times.injectLoadingIndicator,
      injectRouteAnnouncer: times.injectRouteAnnouncer,
      injectAnnouncer: times.injectAnnouncer,
    }
    for (const [name, fn] of Object.entries(all))
      expect(() => (fn as () => unknown)(), name).toThrow(
        `NG0203: ${name}() can only be used within an injection context`,
      )
  })
})

describe("indicators", () => {
  const indicators = async () => bodyOf([{ id: "indicators", component: await page("pages/indicators") }])

  test("LoadingIndicator renders the bar element with no style on the server", async () => {
    const body = await indicators()
    const bar = body.match(/<hamur-loading-indicator\b[^>]*>/)?.[0] ?? ""
    expect(bar).toContain("data-hamur-loading-indicator")
    expect(bar).toContain('aria-hidden="true"')
    expect(bar).not.toContain("style=")
    expect(body).toContain("Bar: 0 false false")
  })

  test("the first RouteAnnouncer holds #__hamur_announcer, polite and atomic; a second one is inert", async () => {
    const body = await indicators()
    const tags = body.match(/<hamur-route-announcer\b[^>]*>/g) ?? []
    expect(tags).toHaveLength(2)
    expect(tags[0]).toContain('id="__hamur_announcer"')
    expect(tags[0]).toContain('aria-live="polite"')
    expect(tags[0]).toContain('aria-atomic="true"')
    expect(tags[0]).toContain('role="status"')
    expect(tags[1]).toContain('aria-live="off"')
    expect(tags[1]).not.toContain("__hamur_announcer")
    expect(body).toContain("Route: |polite")
  })

  test("Announcer renders the polite status region and the assertive alert region", async () => {
    const body = await indicators()
    expect(body).toMatch(
      /<div[^>]*id="__hamur_announcer_polite"[^>]*role="status"|<div[^>]*role="status"[^>]*id="__hamur_announcer_polite"/,
    )
    expect(body).toMatch(
      /<div[^>]*id="__hamur_announcer_assertive"[^>]*role="alert"|<div[^>]*role="alert"[^>]*id="__hamur_announcer_assertive"/,
    )
    expect(body).toContain("Page: |polite")
  })
})

describe("injectData(reads)", () => {
  const pages = async () => readsPages(await page("pages/reads-case"), await page("pages/boom"))
  const texts = async ({ components, payload }: { components: RenderEntry[]; payload: RenderContext["payload"] }) =>
    italics(await bodyOf(components, { payload }))

  test("a layout, its page and a slot of the page each get their own data and that of the levels above", async () => {
    expect(await texts((await pages()).levels)).toEqual(LEVELS)
  })

  test("a boundary gets the data of the layout, and HAMUR_E3083 for its page's own", async () => {
    const { caughtByTheRender, caughtByTheLoad } = await pages()
    expect(await texts(caughtByTheRender)).toEqual(COVERED)
    expect(await texts(caughtByTheLoad)).toEqual(COVERED)
  })

  test("a kept page reads the data it was kept with", async () => {
    const { components, payload } = (await pages()).levels
    const { outlets: _, ...blog } = components[1]!
    const tree = { components: [{ ...blog, props: { label: "kept" } }] }
    const unit: KeptUnit = { key: "a", tree, payload, route: route({ name: "blog" }) }
    const body = await bodyOf([
      { ...components[0]!, component: Layout, kept: [unit] },
      { id: "home", component: Home, keepalive: "b" },
    ])
    expect(italics(body)).toEqual(["kept: hi ada E3082"])
  })

  test("a page being left keeps its data, one on screen only has its own", async () => {
    const { components, payload } = (await pages()).levels
    const app = makeApp()
    const source = (now: RenderEntry[], held: RenderContext["payload"]) => ({
      app,
      route: route(),
      tree: { components: now },
      payload: held,
    })
    const state = createState(source(components, payload))
    const injector = Injector.create({
      providers: [{ provide: HAMUR_LEVEL, useValue: 1 }, ...hamurProviders(app, state, () => {})],
    })
    const calls = runInInjectionContext(injector, () => DECLARATIONS.map((reads) => dataApi.injectData(reads)))
    expect(shown("page", calls)).toBe("page: hi ada E3082")
    state.write(source([components[0]!, { id: "other", component: Home }], { data: {} }))
    expect(shown("page", calls)).toBe("page: hi ada E3082")
    state.write(source(components, { data: {} }))
    expect(shown("page", calls)).toBe("page: E3082 E3082 E3082")
  })
})

describe("keep-alive", () => {
  const unit = async (key: string): Promise<KeptUnit> => ({
    key,
    tree: { components: [{ id: key, component: await page("pages/kept") }] },
    payload: {},
    route: route({ name: key }),
  })

  test("a kept unit renders hidden beside the current page, each in a div with its key", async () => {
    const body = await bodyOf([
      { id: "layout:default", component: Layout, kept: [await unit("a")] },
      { id: "home", component: await page("pages/kept"), keepalive: "b" },
    ])
    const wrappers = body.match(/<div\b[^>]*data-hamur-keepalive="[^"]*"[^>]*>/g) ?? []
    expect(wrappers).toHaveLength(2)
    expect(wrappers[0]).toContain('data-hamur-keepalive="a"')
    expect(wrappers[0]).toContain("hidden")
    expect(wrappers[1]).toContain('data-hamur-keepalive="b"')
    expect(wrappers[1]).not.toContain("hidden")
    expect(body.match(/Kept page kept/g)).toHaveLength(2)
  })

  test("with kept units off the page renders bare, and the top level of an app with no layout keeps its units", async () => {
    const bare = await bodyOf([
      { id: "layout:default", component: Layout },
      { id: "home", component: await page("pages/kept") },
    ])
    expect(bare).not.toContain("data-hamur-keepalive")
    const entry = { id: "home", component: await page("pages/kept"), keepalive: "b" }
    const top = await render(context([], { tree: { components: [entry], kept: [await unit("a")] } }))
    expect(top.body as string).toContain('data-hamur-keepalive="a"')
    expect(top.body as string).toContain('data-hamur-keepalive="b"')
  })

  test("onPageActivated and onPageDeactivated run after the commit, every deactivation before any activation", async () => {
    const { activation, setHidden, shown } = await import("hamur/adapter")
    const log: string[] = []
    const a = activation(undefined, false)
    const b = activation(undefined, true)
    a.on.add(() => log.push("+a"))
    a.off.add(() => log.push("-a"))
    b.on.add(() => log.push("+b"))
    b.off.add(() => log.push("-b"))
    setHidden(b, false)
    setHidden(a, true)
    expect(log).toEqual([])
    await Promise.resolve()
    expect(log).toEqual(["-a", "+b"])
    expect(shown(a)).toBe(false)
    const nested = activation(a, false)
    expect(shown(nested)).toBe(false)
    setHidden(a, false)
    await Promise.resolve()
    expect(shown(nested)).toBe(true)
  })
})

describe("MarkdownTree", () => {
  const ast = [
    "root",
    {},
    ["h1", { id: "hello" }, "Hello"],
    ["p", {}, "A ", ["a", { href: "/calls" }, "link"], " & ", ["a", { href: "https://x.dev/" }, "out"]],
  ]
  const rendered = async (props: Record<string, unknown>) =>
    bodyOf([{ id: "md", component: await page("pages/markdown-host"), props }])

  test("it renders the AST as elements, an internal link as the anchor Link writes, and keeps the host out of hydration", async () => {
    const body = await rendered({ value: ast })
    expect(body).toMatch(/<hamur-markdown[^>]*ngskiphydration="true"[^>]*>/i)
    expect(body).toContain('<h1 id="hello">Hello</h1>')
    const internal = body.match(/<a\b[^>]*href="\/calls"[^>]*>/)?.[0] ?? ""
    expect(internal).toContain("data-hamur-prefetch")
    expect(body).toMatch(/<a\b[^>]*href="https:\/\/x\.dev\/"[^>]*>out<\/a>/)
    expect(body).toContain("A <a")
    expect(body).toContain("&amp;")
  })

  test("a component node renders its component with the props it declares as inputs, the others as attributes, and its slots projected", async () => {
    const { Callout } = (await import("../test/app/components/Callout.ts")) as { Callout: unknown }
    const body = await rendered({
      value: [
        "root",
        {},
        [
          "callout",
          { tone: "warn", "data-x": "1" },
          ["span", {}, "body text"],
          ["template", { slot: "footer" }, "note"],
        ],
        ["unknown-tag", { id: "u" }, "inside"],
      ],
      components: { callout: Callout },
    })
    expect(body).toMatch(/<app-callout[^>]*data-x="1"[^>]*>/)
    expect(body).toMatch(/<aside[^>]*data-tone="warn"[^>]*><span>body text<\/span><footer>note<\/footer>/)
    expect(body).toContain('<unknown-tag id="u">inside</unknown-tag>')
  })

  test("html nodes are left out unless raw is given", async () => {
    const value = ["root", {}, ["html", {}, '<b id="raw">raw</b>']]
    expect(await rendered({ value })).not.toContain('id="raw"')
    expect(await rendered({ value, raw: (html: string) => html })).toContain('<b id="raw">raw</b>')
  })
})

describe("generated modules", () => {
  beforeAll(async () => {
    await mkdir(join(TEST_ROOT, "node_modules/@hamur"), { recursive: true })
    await symlink(resolve(TEST_ROOT, ".."), join(TEST_ROOT, "node_modules/@hamur/adapter-angular")).catch(() => {})
  })
  const generated = async (dir: string, name: string, contents: string) => {
    const folder = join(TEST_ROOT, ".hamur", dir)
    await mkdir(folder, { recursive: true })
    const path = join(folder, name)
    await writeFile(path, contents)
    return path
  }
  const outlet = async (type: unknown, props: Record<string, unknown> = {}) =>
    bodyOf([{ id: "host", component: await page("pages/outlet-host"), props: { type, ...props } }])

  test("an ?component SVG renders its elements with ids per instance, aria-hidden unless it has a title, and no selector", async () => {
    const { svgComponent } = await import("./svg.ts")
    const source = {
      attrs: { xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 24 24" },
      children: [
        { tag: "defs", attrs: {}, children: [{ tag: "linearGradient", attrs: { id: [{ id: "g" }] }, children: [] }] },
        { tag: "path", attrs: { d: "M0 0h24v24H0z", fill: ["url(#", { id: "g" }, ")"] }, children: [] },
        "{{ not an interpolation }}",
      ],
      decorative: true,
      file: "/app/logo.svg",
    }
    const { contents, extension } = svgComponent.module(source as never)
    expect(extension).toBe(".ts")
    const path = await generated("svg", "logo.ts", contents)
    const { default: Logo } = (await import(path)) as { default: Type<unknown> }
    const { reflectComponentType } = await import("@angular/core")
    expect(reflectComponentType(Logo)?.inputs.map((input) => input.templateName)).toEqual(["title"])
    const body = await outlet(Logo, { inputs: { title: "Logo" }, second: {} })
    const roots = body.match(/<svg\b[^>]*>/g) ?? []
    expect(roots).toHaveLength(2)
    expect(roots[0]).not.toContain("aria-hidden")
    expect(roots[1]).toContain('aria-hidden="true"')
    expect(body).toMatch(/<title>Logo<\/title>/)
    expect(body.match(/<title>/g)).toHaveLength(1)
    expect(body).toContain('id="hamur-0-g"')
    expect(body).toContain('id="hamur-1-g"')
    expect(body).toContain('fill="url(#hamur-0-g)"')
    expect(body).toContain('fill="url(#hamur-1-g)"')
    expect(body).toMatch(/viewbox="0 0 24 24"/i)
    expect(body).toContain("{{ not an interpolation }}")
  }, 60_000)

  test("a Markdown page is a component rendering its AST with MarkdownTree, and its head is set", async () => {
    const { markdownComponent } = await import("./markdown-page.ts")
    const { contents, extension } = markdownComponent.module({
      document: {
        title: "Hello",
        frontmatter: { description: "About it" },
        ast: ["root", {}, ["h1", { id: "hello" }, "Hello"], ["p", {}, "Body ", ["a", { href: "/calls" }, "Calls"]]],
      },
      file: "/app/pages/hello.md",
      components: {},
      html: false,
    } as never)
    expect(extension).toBe(".ts")
    const path = await generated("markdown", "hello.ts", contents)
    const { default: Page } = (await import(path)) as { default: Type<unknown> }
    const head = createHead()
    const app = createAppContext({ state: createAppState(), config: { public: {} } as AppContext["config"], head })
    const body = await bodyOf([{ id: "hello", component: Page }], { app, head })
    expect(body).toContain('<h1 id="hello">Hello</h1>')
    expect(body).toMatch(/<a\b[^>]*href="\/calls"[^>]*>Calls<\/a>/)
    const text = head.render().head.join("")
    expect(text).toContain("<title>Hello</title>")
    expect(text).toContain('content="About it"')
  }, 60_000)

  test("two Markdown pages with the same document differ in their component definition, so Angular gives them different ids", async () => {
    const { markdownComponent } = await import("./markdown-page.ts")
    const page = (file: string) =>
      markdownComponent.module({
        document: { title: "T", frontmatter: {}, ast: ["root", {}, ["p", {}, "Body"]] },
        file,
        components: {},
        html: false,
      } as never).contents
    expect(page("/app/pages/a.md")).not.toBe(page("/app/pages/b.md"))
  })

  test("a client-only component's wrapper carries the real selector and inputs: nothing on the server, the chunk of its file on the client", async () => {
    const adapter = (await import("./adapter.ts")).default
    const stub = (target: "client" | "server", file?: string) =>
      adapter.clientComponent!.module({ name: "Chart", target, ...(file ? { file } : {}) })
    const real = join(TEST_ROOT, "app/components/Chart.client.ts")
    const clientStub = stub("client", real)
    const clientPath = await generated("client-components", "Chart-client.ts", clientStub.contents)
    const client = (await compile.transform(clientStub.contents, {
      id: clientPath,
      loader: "ts",
      target: "client",
      dev: false,
    })) as { code: string }
    expect(client.code).toContain('"@hamur/adapter-angular/runtime/client"')
    expect(client.code).toContain('selectors: [["chart-view"]]')
    expect(client.code).toMatch(/inputs: \{\s*i0: \[0, "data", "i0"\],\s*i1: \[0, "caption", "i1"\]\s*\}/)
    expect(client.code).toContain(`import(${JSON.stringify(real)})`)
    expect(client.code).toContain("ɵɵdefineComponent")
    const serverStub = stub("server")
    const serverPath = await generated("client-components", "Chart-server.ts", serverStub.contents)
    const { default: Wrapper } = (await import(serverPath)) as { default: Type<unknown> }
    const { reflectComponentType } = await import("@angular/core")
    const mirror = reflectComponentType(Wrapper)
    expect(mirror?.selector).toBe("chart-view")
    expect(mirror?.inputs.map((input) => input.templateName)).toEqual(["data", "caption"])
    const body = await outlet(Wrapper, { inputs: { data: 3, caption: "c" } })
    expect(body).toMatch(/<chart-view[^>]*><\/chart-view>/)
    expect(body).not.toContain("Chart 3")
  }, 60_000)

  test("a server-only component's server wrapper renders the component inside hamur-component with ids of its own", async () => {
    const adapter = (await import("./adapter.ts")).default
    const stub = adapter.serverComponent!.module({
      name: "Card",
      target: "server",
      file: join(TEST_ROOT, "app/components/Card.server.ts"),
    })
    const path = await generated("server-components", "Card-server.ts", stub.contents)
    const { default: Wrapper } = (await import(path)) as { default: Type<unknown> }
    const body = await outlet(Wrapper, { inputs: { title: "Hi" } })
    expect(body).toMatch(/<hamur-component[^>]*\bname="Card"[^>]*\buid="hamur-0"[^>]*>[\s\S]*<h2[^>]*>Card Hi<\/h2>/)
    expect(body).toContain('id="hamur-0-hamur-0"')
  }, 60_000)

  test("readDefinition reads the selectors and the public input names the compiler wrote, and nothing from a file with no component", async () => {
    const { readDefinition } = await import("./definition.ts")
    const { default: ts } = await import("typescript")
    const code = `class A {}
A.ɵcmp = /*@__PURE__*/ i0.ɵɵdefineComponent({ type: A, selectors: [["a-b"], ["", "aBc", ""]], inputs: { first: [1, "first", "first"], second: "second", third: [2, "alias", "third", i0.numberAttribute] }, decls: 1, vars: 0, template: function A_Template(rf, ctx) { if (rf & 1) { i0.ɵɵtext(0, "x, y: { z }") } }, encapsulation: 2 });`
    expect(readDefinition(`${code}\nexport { A as default }`, ts)).toEqual({
      selectors: '[["a-b"], ["", "aBc", ""]]',
      inputs: ["first", "second", "alias"],
    })
    expect(readDefinition(`${code}\nexport default A`, ts)?.inputs).toEqual(["first", "second", "alias"])
    expect(readDefinition("export const x = 1", ts)).toBeUndefined()
  })

  test("a wrapper whose selector holds :not() is HAMUR_E4609", async () => {
    const { selectorOf } = await import("./definition.ts")
    expect(() => selectorOf('[["a",1,"b"]]')).toThrow("HAMUR_E4609 a selector with :not() cannot be a wrapper")
  })
})

test("a Link to a named route inside an island is HAMUR_E4611: an island ships no route table", async () => {
  const { islandHref } = await import("./context.ts")
  expect(islandHref({ baseURL: "/app/" })("/a")).toBe("/app/a")
  expect(islandHref({ baseURL: "/", href: (path) => `/shown${path}` })("/a")).toBe("/shown/a")
  expect(() => islandHref({ baseURL: "/" })({ name: "post" } as never)).toThrow(
    'HAMUR_E4611 Link to the route "post" cannot render in an island; give it a path',
  )
})

test("useRouter().navigate in an island throws on an island page and navigates on the client on a fully hydrated page", async () => {
  const ctx = { app: makeApp(), route: route(), baseURL: "/", idPrefix: "i0", slots: {} }
  const { islandSource } = await import("./context.ts")
  const routerOn = (context: Parameters<typeof islandSource>[2]) => {
    const state = createState(islandSource(Home, {}, context))
    const injector = Injector.create({ providers: hamurProviders(context.app, state, () => {}) })
    return runInInjectionContext(injector, () => routing.injectRouter())
  }
  const calls: unknown[] = []
  const navigator = {
    navigate: async (to: string, options?: { replace?: boolean }) => void calls.push([to, options]),
  }
  nameNavigateTo()
  try {
    const onIslandPage = routerOn(ctx)
    expect(() => onIslandPage.navigate("/x")).toThrow(
      "navigate() is not available in an island; call navigateTo(to) of hamur/app",
    )
    const hydrated = routerOn({ ...ctx, baseURL: "/app/", navigator })
    await hydrated.navigate("/x")
    await hydrated.replace("/y")
    expect(calls).toEqual([
      ["/app/x", undefined],
      ["/app/y", { replace: true }],
    ])
    expect(() => hydrated.back()).toThrow("back() is only available in the browser")
  } finally {
    setIslandNavigateError(undefined)
  }
})

test("an island reference writes the server's attributes but uid, ssr and slot-uid on its element, and connects the islands once", async () => {
  const { Island, HAMUR_ISLAND_ELEMENT } = await import("./island.ts")
  const { HAMUR_APP } = await import("./context.ts")
  const { HAMUR_IDS } = await import("./client-parts.ts")
  const { APP_ID, ApplicationRef, ElementRef, DestroyRef, PendingTasks, PLATFORM_ID, Renderer2 } =
    await import("@angular/core")
  const connects = recordConnects()
  const app = makeApp()
  const renderer = {
    createElement: (tag: string) => new FakeElement(tag),
    setAttribute: (el: FakeElement, name: string, value: string) => el.setAttribute(name, value),
    appendChild: (parent: FakeElement, child: FakeElement) => void parent.appendChild(child),
  }
  const write = (component: unknown, inputs: { props?: object; on?: string; persist?: string }) => {
    const host = new FakeElement("hamur-island")
    const injector = Injector.create({
      providers: [
        { provide: ElementRef, useValue: { nativeElement: host } },
        { provide: Renderer2, useValue: renderer },
        { provide: ApplicationRef, useValue: {} },
        { provide: DestroyRef, useValue: {} },
        { provide: PendingTasks, useValue: {} },
        { provide: PLATFORM_ID, useValue: "browser" },
        { provide: APP_ID, useValue: "app" },
        { provide: HAMUR_IDS, useValue: { next: 0, prefix: "" } },
        { provide: HAMUR_APP, useValue: app },
        { provide: HAMUR_ISLAND_ELEMENT, useValue: "hamur-island" },
      ],
    })
    const element = runInInjectionContext(injector, () => new Island())
    Object.assign(element, {
      component: () => component,
      props: () => inputs.props,
      on: () => inputs.on,
      persist: () => inputs.persist,
      persistProps: () => false,
    })
    element.ngOnChanges()
    return {
      attributes: () => Object.fromEntries(host.attrs),
      change(next: unknown) {
        Object.assign(element, { component: () => next })
        element.ngOnChanges()
      },
    }
  }
  const g = globalThis as Record<string, unknown>
  g.document = {}
  let written: Record<string, string>[]
  let changed: Record<string, string>
  try {
    const first = write(counter, { props: { start: 1 }, on: "visible", persist: "p" })
    written = [first.attributes(), write(badge, {}).attributes()]
    first.change(toggle)
    changed = first.attributes()
  } finally {
    delete g.document
  }
  await Bun.sleep(0)
  delete g[appGlobal("_import")]
  expect(written).toEqual([
    {
      component: "#hamur-chunk/islands/vue/Counter",
      library: "vue",
      on: "visible",
      props: stringify({ start: 1 }, "props"),
      persist: "p",
    },
    { component: "#hamur-chunk/islands/solid/Badge", library: "solid", on: "load", props: stringify({}, "props") },
  ])
  expect(changed).toEqual({ ...written[0], component: "#hamur-chunk/islands/vue/Toggle" })
  expect(connects).toEqual([app])
})
