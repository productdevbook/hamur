import { expect, test } from "bun:test"
import { createHead } from "../app/head.ts"
import { parseDocumentTemplate } from "../shared/document-template.ts"
import { resolveCsp } from "../config/defaults.ts"
import { cspHash } from "../shared/csp.ts"
import {
  assetTags,
  documentEnd,
  documentStart,
  entryScript,
  importMapTag,
  importMapText,
  modulePreloads,
  modulePreloadScript,
  nonceMeta,
  payloadScript,
  replaceDeferred,
  speculationRulesTag,
  speculationRulesText,
  startTriggerScript,
  startTriggerText,
  stylePreloads,
  swapScript,
  withImportMap,
} from "./document.ts"
import { createAppHandler, type LazyRoute } from "./handler.ts"

const N = "dGVzdC1ub25jZS0xMjM0NTY3OA=="
const imports = { "#hamur-chunk/entry": "/_hamur/entry-1.js" }
const scripts = ["/_hamur/entry-1.js", "/_hamur/a.js"]
const assets = {
  css: ["/_hamur/app.css"],
  routeCss: ["/_hamur/route.css"],
}

test("with a nonce, the import map, the payload, the entry script, each modulepreload and each stylesheet carry it", () => {
  expect(importMapTag(importMapText(imports), N)).toBe(
    `<script type="importmap" nonce="${N}">{"imports":{"#hamur-chunk/entry":"/_hamur/entry-1.js"}}</script>`,
  )
  expect(payloadScript({ route: "index" }, N)).toStartWith(
    `<script type="application/json" id="__hamur_payload" nonce="${N}">`,
  )
  expect(entryScript("/_hamur/entry-1.js", N)).toBe(
    `<script type="module" src="/_hamur/entry-1.js" nonce="${N}" fetchpriority="low"></script>`,
  )
  expect(modulePreloads(scripts, N)).toBe(
    `<link rel="modulepreload" href="/_hamur/entry-1.js" nonce="${N}" fetchpriority="low">` +
      `<link rel="modulepreload" href="/_hamur/a.js" nonce="${N}" fetchpriority="low">`,
  )
  expect(assetTags(assets, N)).toEqual([
    `<link rel="stylesheet" href="/_hamur/app.css" nonce="${N}">`,
    `<link rel="stylesheet" href="/_hamur/route.css" nonce="${N}" data-hamur-css>`,
  ])
  expect(nonceMeta(N)).toBe(`<meta property="csp-nonce" nonce="${N}">`)
  expect(nonceMeta(N)).not.toContain("content=")
})

test("the islands' CSS is linked after the global CSS and before the routes', a file of both at the route's place", () => {
  const css = (url: string, attributes = "") => `<link rel="stylesheet" href="/_hamur/${url}"${attributes}>`
  expect(
    assetTags({
      ...assets,
      islandCss: ["/_hamur/card.css", "/_hamur/app.css", "/_hamur/counter.css"],
      routeCss: ["/_hamur/root.css", "/_hamur/card.css", "/_hamur/route.css"],
    }),
  ).toEqual([
    css("app.css"),
    css("counter.css"),
    css("root.css", " data-hamur-css"),
    css("card.css", " data-hamur-css"),
    css("route.css", " data-hamur-css"),
  ])
})

test("an island's stylesheet whose rules one of the page's holds is linked no second time, and the page's names it", () => {
  const css = (url: string, attributes = "") => `<link rel="stylesheet" href="/_hamur/${url}"${attributes}>`
  const page = {
    ...assets,
    islandCss: ["/_hamur/card.css", "/_hamur/tabs.css", "/_hamur/only.css"],
    routeCss: ["/_hamur/route.css"],
    held: [
      { css: "/_hamur/card.css", by: ["/_hamur/other.css", "/_hamur/route.css"] },
      { css: "/_hamur/tabs.css", by: ["/_hamur/route.css"] },
      { css: "/_hamur/only.css", by: ["/_hamur/other.css"] },
    ],
  }
  expect(assetTags(page)).toEqual([
    css("app.css"),
    css("only.css"),
    css("route.css", ' data-hamur-css data-hamur-holds="/_hamur/card.css /_hamur/tabs.css"'),
  ])
  expect(stylePreloads(page)).toEqual(
    ["app", "only", "route"].map((name) => `<link rel="preload" as="style" href="/_hamur/${name}.css">`),
  )
})

test("the stylesheets of document components stand between the layout's and the page's; one that is also another's keeps its place, and each is marked", () => {
  const css = (name: string, mark = "") => `<link rel="stylesheet" href="/_hamur/${name}"${mark}>`
  expect(
    assetTags({
      ...assets,
      css: ["/_hamur/app.css", "/_hamur/global.css"],
      routeCss: ["/_hamur/root.css", "/_hamur/layout.css", "/_hamur/route.css"],
      layoutCss: 2,
      componentCss: ["/_hamur/global.css", "/_hamur/layout.css", "/_hamur/alert.css", "/_hamur/route.css"],
    }),
  ).toEqual([
    css("app.css"),
    css("global.css", " data-hamur-component"),
    css("root.css", " data-hamur-css"),
    css("layout.css", " data-hamur-css data-hamur-component"),
    css("alert.css", " data-hamur-component"),
    css("route.css", " data-hamur-css data-hamur-component"),
  ])
})

test("a document component's stylesheet that is also a route's does not move in front of the route around it", () => {
  const tags = assetTags({
    ...assets,
    css: [],
    routeCss: ["/_hamur/parent.css", "/_hamur/page.css"],
    layoutCss: 0,
    componentCss: ["/_hamur/page.css", "/_hamur/alert.css"],
  })
  expect(tags.map((tag) => /href="\/_hamur\/(\w+)\.css"/.exec(tag)![1])).toEqual(["alert", "parent", "page"])
  expect(tags[2]).toContain(" data-hamur-css data-hamur-component")
})

test("without a nonce every tag is what it was", () => {
  expect(importMapTag(importMapText(imports))).toBe(
    `<script type="importmap">{"imports":{"#hamur-chunk/entry":"/_hamur/entry-1.js"}}</script>`,
  )
  expect(payloadScript({ route: "index" })).toStartWith(`<script type="application/json" id="__hamur_payload">`)
  expect(entryScript("/_hamur/entry-1.js")).toBe(
    `<script type="module" src="/_hamur/entry-1.js" fetchpriority="low"></script>`,
  )
  expect(modulePreloads(["/_hamur/entry-1.js", "", "/_hamur/entry-1.js"])).toBe(
    `<link rel="modulepreload" href="/_hamur/entry-1.js" fetchpriority="low">`,
  )
  expect(assetTags(assets)).toEqual([
    `<link rel="stylesheet" href="/_hamur/app.css">`,
    `<link rel="stylesheet" href="/_hamur/route.css" data-hamur-css>`,
  ])
  expect(importMapTag(importMapText(undefined), N)).toBe("")
  expect(entryScript("", N)).toBe("")
})

test("integrity and crossorigin go on the entry script, each modulepreload and each stylesheet, after the nonce; the import map lists every digest", () => {
  const integrity = {
    "/_hamur/entry-1.js": "sha384-ZW50cnk=",
    "/_hamur/a.js": "sha384-YQ==",
    "/_hamur/app.css": "sha384-Y3Nz",
    "/_hamur/other.js": "sha384-b3RoZXI=",
  }
  const subresources = { integrity, crossOrigin: "anonymous" as const }
  expect(entryScript("/_hamur/entry-1.js", N, subresources)).toBe(
    `<script type="module" src="/_hamur/entry-1.js" nonce="${N}" integrity="sha384-ZW50cnk=" crossorigin="anonymous" fetchpriority="low"></script>`,
  )
  expect(modulePreloads(scripts, undefined, subresources)).toBe(
    `<link rel="modulepreload" href="/_hamur/entry-1.js" integrity="sha384-ZW50cnk=" crossorigin="anonymous" fetchpriority="low">` +
      `<link rel="modulepreload" href="/_hamur/a.js" integrity="sha384-YQ==" crossorigin="anonymous" fetchpriority="low">`,
  )
  expect(assetTags(assets, undefined, subresources)).toEqual([
    `<link rel="stylesheet" href="/_hamur/app.css" integrity="sha384-Y3Nz" crossorigin="anonymous">`,
    `<link rel="stylesheet" href="/_hamur/route.css" crossorigin="anonymous" data-hamur-css>`,
  ])
  expect(modulePreloads(["/_hamur/entry-1.js"], undefined, { crossOrigin: "use-credentials" })).toBe(
    `<link rel="modulepreload" href="/_hamur/entry-1.js" crossorigin="use-credentials" fetchpriority="low">`,
  )
  expect(importMapTag(importMapText(imports, integrity))).toBe(
    `<script type="importmap">{"imports":{"#hamur-chunk/entry":"/_hamur/entry-1.js"},"integrity":{"/_hamur/entry-1.js":"sha384-ZW50cnk=","/_hamur/a.js":"sha384-YQ==","/_hamur/app.css":"sha384-Y3Nz","/_hamur/other.js":"sha384-b3RoZXI="}}</script>`,
  )
  expect(importMapTag(importMapText(imports, {}))).toBe(importMapTag(importMapText(imports)))
})

test("modulePreloadScript adds to the head the links modulePreloads writes, and leaves nothing of itself", () => {
  const subresources = { integrity: { "/_hamur/a.js": "sha384-YQ==" }, crossOrigin: "anonymous" as const }
  const urls = [...scripts, "/_hamur/a.js", "/_hamur/x</script>&amp;.js"]
  const script = modulePreloadScript(urls, N, subresources)
  const [, nonce, text] = /^<script nonce="([^"]*)">([^<&]*)<\/script>$/.exec(script)!
  expect(nonce).toBe(N)
  const added: Array<Record<string, string>> = []
  let removed = 0
  const document = {
    createElement: (tag: string) => {
      const attributes: Record<string, string> = { tag }
      return {
        attributes,
        set rel(value: string) {
          attributes.rel = value
        },
        setAttribute: (name: string, value: string) => void (attributes[name] = value),
      }
    },
    head: { append: (link: { attributes: Record<string, string> }) => void added.push(link.attributes) },
    currentScript: { remove: () => void removed++ },
  }
  new Function("document", text!)(document)
  const link = { tag: "link", rel: "modulepreload", nonce: N, crossorigin: "anonymous", fetchpriority: "low" }
  expect(added).toEqual([
    { ...link, href: "/_hamur/entry-1.js" },
    { ...link, href: "/_hamur/a.js", integrity: "sha384-YQ==" },
    { ...link, href: "/_hamur/x</script>&amp;.js" },
  ])
  expect(removed).toBe(1)
  expect(modulePreloadScript(["/_hamur/a.js"])).toStartWith("<script>")
  expect(modulePreloadScript([])).toBe("")
})

test("stylePreloads lists each linked stylesheet once, with what its link carries, and none written in the document", () => {
  const subresources = {
    integrity: { "/_hamur/app.css": "sha384-Y3Nz" },
    crossOrigin: "anonymous" as const,
    inline: { "/_hamur/route.css": "a{}" },
  }
  expect(
    stylePreloads({ css: assets.css, routeCss: ["/_hamur/app.css", "/_hamur/route.css"] }, N, subresources),
  ).toEqual([
    `<link rel="preload" as="style" href="/_hamur/app.css" nonce="${N}" integrity="sha384-Y3Nz" crossorigin="anonymous">`,
  ])
  expect(stylePreloads(assets)).toEqual([
    '<link rel="preload" as="style" href="/_hamur/app.css">',
    '<link rel="preload" as="style" href="/_hamur/route.css">',
  ])
})

test("the csp-nonce meta goes after the charset and viewport metas and before the import map", () => {
  const head = ['<meta charset="utf-8">', '<meta name="viewport" content="x">', "<title>t</title>"]
  expect(withImportMap(head, nonceMeta(N), importMapTag(importMapText(imports), N))).toEqual([
    head[0],
    head[1],
    nonceMeta(N),
    importMapTag(importMapText(imports), N),
    head[2],
  ])
  expect(withImportMap(head, "", "")).toBe(head)
})

test("createHead({ nonce }) writes it on each useHead script, style and stylesheet link without a nonce of its own", () => {
  const head = createHead({ nonce: N })
  head.push({
    script: [
      { src: "/a.js" },
      { innerHTML: "window.x = 1", id: "inline" },
      { src: "/own.js", nonce: "own-nonce-value-0123456789" },
    ],
    style: [{ innerHTML: "a{}" }],
    link: [
      { rel: "stylesheet", href: "/a.css" },
      { rel: "preload", as: "style", href: "/b.css" },
      { rel: "preload", as: "image", href: "/c.png" },
      { rel: "canonical", href: "https://x.example/" },
    ],
  })
  const tags = head.render().head
  expect(tags).toContain(`<link rel="stylesheet" href="/a.css" nonce="${N}" data-hamur-head>`)
  expect(tags).toContain(`<link rel="preload" as="style" href="/b.css" nonce="${N}" data-hamur-head>`)
  expect(tags).toContain(`<link rel="canonical" href="https://x.example/" data-hamur-head>`)
  expect(tags).toContain(`<link rel="preload" as="image" href="/c.png" data-hamur-head>`)
  expect(tags).toContain(`<script src="/a.js" nonce="${N}" data-hamur-head></script>`)
  expect(tags).toContain(`<script id="inline" nonce="${N}" data-hamur-head>window.x = 1</script>`)
  expect(tags).toContain(`<script src="/own.js" nonce="own-nonce-value-0123456789" data-hamur-head></script>`)
  expect(tags).toContain(`<style nonce="${N}" data-hamur-head>a{}</style>`)
  const plain = createHead()
  plain.push({ script: [{ src: "/a.js" }] })
  expect(plain.render().head).toEqual([`<script src="/a.js" data-hamur-head></script>`])
})

test("documentStart and documentEnd write the root tag with escaped attributes after the id", () => {
  const parts = { head: [], htmlAttrs: "", bodyAttrs: "", bodyPrepend: [], bodyAppend: [], body: "" }
  expect(documentStart(parts, "__hamur")).toEndWith('<body><div id="__hamur">')
  expect(documentEnd(parts)).toStartWith("</div>")
  const root = { tag: "main", attrs: { class: "app", title: 'a"<b' } }
  expect(documentStart(parts, "__hamur", root)).toEndWith('<body><main id="__hamur" class="app" title="a&quot;&lt;b">')
  expect(documentEnd(parts, undefined, undefined, root)).toBe("</main></body></html>")
})

test("a mixed head renders by the Capo weights and the import map is third, after charset and viewport", () => {
  const head = createHead()
  head.push({
    title: "T",
    meta: [{ name: "description", content: "d" }, { name: "viewport", content: "v" }, { charset: "utf-8" }],
    link: [
      { rel: "prefetch", href: "/next" },
      { rel: "preload", href: "/h.webp", as: "image" },
      { rel: "preconnect", href: "https://cdn.example" },
    ],
    script: [{ src: "/defer.js", defer: "" }, { src: "/sync.js" }, { src: "/async.js", async: "" }],
  })
  const tags = withImportMap(head.render().head, importMapTag(importMapText(imports)))
  expect(tags.map((tag) => tag.match(/(?:href|src|name)="([^"]+)"/)?.[1] ?? tag)).toEqual([
    '<meta charset="utf-8" data-hamur-head>',
    "viewport",
    '<script type="importmap">{"imports":{"#hamur-chunk/entry":"/_hamur/entry-1.js"}}</script>',
    "<title>T</title>",
    "https://cdn.example",
    "/async.js",
    "/sync.js",
    "/h.webp",
    "/defer.js",
    "/next",
    "description",
  ])
})

test("a template gets the merged html and body tags, the head at its marker and the root, scripts and teleports at the body marker", () => {
  const template = parseDocumentTemplate(
    '<!DOCTYPE html>\n<html lang="en">\n<head>\n<!--hamur-head-->\n</head>\n<body class="embed">\n<!--hamur-body-->\n</body>\n</html>\n',
  )!
  const parts = {
    htmlAttrs: 'dir="rtl"',
    head: ["<title>t</title>"],
    bodyAttrs: 'class="wide"',
    bodyPrepend: ["<i></i>"],
    body: "",
    bodyAppend: ["<script></script>"],
  }
  expect(documentStart(parts, "app", undefined, template)).toBe(
    '<!DOCTYPE html>\n<html lang="en" dir="rtl">\n<head>\n<title>t</title>\n</head>\n<body class="wide">\n<i></i><div id="app">',
  )
  expect(documentEnd(parts, { "#teleports": "<b></b>", body: "<u></u>" }, undefined, undefined, template)).toBe(
    '</div><div id="teleports"><b></b></div><script></script><u></u>\n</body>\n</html>\n',
  )
  expect(documentStart({ ...parts, htmlAttrs: "", bodyAttrs: "" }, "app", undefined, template)).toContain(
    '<body class="embed">',
  )
})

const paths = {
  server: ["/api/users/:id", "/auth/logout", "/files/**:_?"],
  public: ["/robots.txt", "/docs/**"],
  proxy: ["/legacy/**"],
  redirect: ["/old"],
}
const routeRules = {
  "/count/**": { speculation: false },
  "POST /form": { speculation: false },
  "/blog/**": { swr: 60 },
} as const
const EXCLUDED = [
  "/_hamur/*",
  "/api/users/:id{/}?",
  "/auth/logout{/}?",
  "/files{/*}?",
  "/robots.txt",
  "/docs/*",
  "/legacy{/*}?",
  "/old{/}?",
  "/count{/*}?",
]
const notLinks = (hrefs: string[]) => ({
  not: { or: [...hrefs.map((href) => ({ href_matches: href })), { selector_matches: '[data-hamur-prefetch="none"]' }] },
})

test("a document with no client speculates every link below baseURL except Hamur's paths, server routes, public files, proxy, redirect and speculation: false patterns", () => {
  const rules = JSON.parse(speculationRulesText({ prefetch: "moderate" }, "bare", { baseURL: "/", paths, routeRules }))
  expect(Object.keys(rules)).toEqual(["prefetch"])
  expect(rules.prefetch).toHaveLength(1)
  expect(rules.prefetch[0]).toEqual({
    source: "document",
    where: { and: [{ href_matches: "/*" }, notLinks(EXCLUDED)] },
    eagerness: "moderate",
  })
})

test("a document with a client selects only data-hamur-reload and rel=external links; every pattern is below baseURL", () => {
  const rules = JSON.parse(
    speculationRulesText({ prefetch: "conservative", prerender: "moderate" }, "client", {
      baseURL: "/app/",
      paths: { server: [], public: [], proxy: [], redirect: ["/old"] },
    }),
  )
  const where = {
    and: [
      { href_matches: "/app/*" },
      { selector_matches: 'a[data-hamur-reload], a[rel~="external"]' },
      notLinks(["/app/_hamur/*", "/app/old{/}?"]),
    ],
  }
  expect(rules).toEqual({
    prefetch: [{ source: "document", where, eagerness: "conservative" }],
    prerender: [{ source: "document", where, eagerness: "moderate" }],
  })
})

test("a document whose islands run leaves out the links inside data-hamur-swap, and keeps those inside data-hamur-swap=false", () => {
  const rules = JSON.parse(
    speculationRulesText({ prefetch: "moderate" }, "islands", {
      baseURL: "/",
      paths: { server: [], public: [], proxy: [], redirect: [] },
    }),
  )
  const on = '[data-hamur-swap]:not([data-hamur-swap="false"])'
  const off = '[data-hamur-swap="false"]'
  expect(rules.prefetch[0].where.and).toEqual([
    { href_matches: "/*" },
    {
      not: {
        or: [
          { href_matches: "/_hamur/*" },
          { selector_matches: '[data-hamur-prefetch="none"]' },
          { selector_matches: `:is(${on}, ${on} *):not(${on} ${off}, ${on} ${off} *)` },
        ],
      },
    },
  ])
})

test("a pattern is written as a URL pattern, its literal text escaped; no action writes no rules", () => {
  const offRules = {
    "/x/*": { speculation: false },
    "/u/:id(\\d+)": { speculation: false },
    "/p/:slug?": { speculation: false },
    "/": { speculation: false },
  } as const
  const rules = JSON.parse(
    speculationRulesText({ prerender: "eager" }, "bare", {
      baseURL: "/",
      paths: { server: ["/report-:year.csv"], public: ["/a b(1)%.txt"], proxy: [], redirect: [] },
      routeRules: offRules,
    }),
  )
  const hrefs = rules.prerender[0].where.and[1].not.or.flatMap((entry: { href_matches?: string }) =>
    entry.href_matches ? [entry.href_matches] : [],
  )
  expect(hrefs.slice(0, 3)).toEqual(["/_hamur/*", "/report-:year.csv{/}?", "/a b\\(1\\)%25.txt"])
  expect([...hrefs.slice(3)].sort()).toEqual(["/", "/p/:slug?{/}?", "/u/:id{/}?", "/x/:_1{/}?"])
  for (const option of [{}, { prefetch: false, prerender: false }] as const)
    expect(speculationRulesText(option, "bare", { baseURL: "/", paths })).toBe("")
})

test("the pages a navigation enters by a document are left out, their static text in lower case too without case", () => {
  const excluded = (caseSensitive: boolean) =>
    JSON.parse(
      speculationRulesText({ prefetch: "moderate" }, "bare", {
        baseURL: "/app/",
        paths: { server: [], public: [], proxy: [], redirect: [] },
        documentPages: ["/Admin/:customer", "/p-:id?.html", "/docs/**:path"],
        caseSensitive,
      }),
    ).prefetch[0].where.and[1]
  const rest = ["/app/:_0{/}?", "/app/docs/*"]
  expect(excluded(true)).toEqual(notLinks(["/app/_hamur/*", "/app/Admin/:customer{/}?", ...rest]))
  expect(excluded(false)).toEqual(
    notLinks(["/app/_hamur/*", "/app/Admin/:customer{/}?", "/app/admin/:customer{/}?", ...rest]),
  )
})

test("every rewrite source is left out, a conditional one too, since its target may be a handler route", () => {
  const rewrite: Array<[string, string | null]> = [
    ["/logout", "/api/logout"],
    ["/promo/**", null],
  ]
  const rules = JSON.parse(
    speculationRulesText({ prefetch: "moderate" }, "bare", {
      baseURL: "/",
      paths: { server: [], public: [], proxy: [], redirect: [], rewrite },
    }),
  )
  expect(rules.prefetch[0].where.and[1]).toEqual(notLinks(["/_hamur/*", "/logout{/}?", "/promo{/*}?"]))
})

test("a server route cannot hold an optional param inside a segment, so no rule writes one", () => {
  const paths = { server: ["/report-:year?.csv"], public: [], proxy: [], redirect: [] }
  expect(() => speculationRulesText({ prefetch: "moderate" }, "bare", { baseURL: "/", paths })).toThrow(
    'unexpected "?" in "report-:year?.csv"',
  )
})

test("the rules script carries the nonce; empty text writes no tag", () => {
  expect(speculationRulesTag('{"prefetch":[]}', N)).toBe(
    `<script type="speculationrules" nonce="${N}">{"prefetch":[]}</script>`,
  )
  expect(speculationRulesTag('{"prefetch":[]}')).toBe(`<script type="speculationrules">{"prefetch":[]}</script>`)
  expect(speculationRulesTag("", N)).toBe("")
})

const speculationPage = (name: string, path: string): LazyRoute => ({
  name,
  path,
  children: [],
  component: async () => ({ default: name }),
})
const speculationApp = (options: Partial<Parameters<typeof createAppHandler>[0]> = {}) =>
  createAppHandler({
    routes: [speculationPage("index", "/"), speculationPage("count", "/count")],
    adapter: { render: async () => ({ body: "<p>x</p>" }) } as never,
    rootId: "r",
    manifest: { entry: "/_hamur/e.js", css: [], routes: {}, importMap: { "#a": "/_hamur/a.js" } },
    errorPage: () => "<h1>error</h1>",
    speculationRules: { prefetch: "moderate" },
    paths: { server: [], public: [], proxy: [], redirect: [] },
    routeRules: { "/count": { speculation: false } },
    writeLine: () => {},
    ...options,
  })
const page = (path: string) => new Request(`http://localhost${path}`, { headers: { accept: "text/html" } })
const rulesOf = (html: string) => html.match(/<script type="speculationrules"[^>]*>([^<]*)<\/script>/)

test("a page document has the rules right after the import map, with the request's nonce; a page whose rule sets speculation: false has none", async () => {
  const response = await speculationApp({ server: { csp: resolveCsp({ mode: "nonce" }) } }).fetch(page("/"))
  const nonce = response.headers.get("content-security-policy")!.match(/'nonce-([^']+)'/)![1]!
  const html = await response.text()
  expect(html).toContain(
    `<script type="importmap" nonce="${nonce}">{"imports":{"#a":"/_hamur/a.js"}}</script><script type="speculationrules" nonce="${nonce}">`,
  )
  const rules = JSON.parse(rulesOf(html)![1]!)
  expect(rules.prefetch[0].where.and[1]).toEqual({ selector_matches: 'a[data-hamur-reload], a[rel~="external"]' })
  expect(rules.prefetch[0].where.and[2]).toEqual(notLinks(["/_hamur/*", "/count{/}?"]))
  expect(rulesOf(await (await speculationApp().fetch(page("/count"))).text())).toBeNull()
})

test("two pages with equal cache settings keep the other keys of their own rules", async () => {
  const { fetch } = speculationApp({ routeRules: { "/": { swr: 60 }, "/count": { swr: 60, speculation: false } } })
  for (let i = 0; i < 2; i++) {
    expect(rulesOf(await (await fetch(page("/"))).text())).not.toBeNull()
    expect(rulesOf(await (await fetch(page("/count"))).text())).toBeNull()
  }
})

test("with app.scripts false the document still gets the rules, selecting every page link; on a hash document their hash is in the policy", async () => {
  const response = await speculationApp({ scripts: false, server: { csp: resolveCsp({ mode: "hash" }) } }).fetch(
    page("/"),
  )
  const html = await response.text()
  const text = rulesOf(html)![1]!
  expect(JSON.parse(text).prefetch[0].where.and).toHaveLength(2)
  expect(html).not.toContain("importmap")
  expect(response.headers.get("content-security-policy")).toContain(await cspHash(text))
})

test("without app.speculationRules no document has the script", async () => {
  expect(rulesOf(await (await speculationApp({ speculationRules: false }).fetch(page("/"))).text())).toBeNull()
})

test("replaceDeferred replaces the whole placeholder, a nested one inside it too, and leaves a missing id alone", () => {
  const html =
    '<main><hamur-defer id="hamur-d0"><p>a</p><hamur-defer id="hamur-d1">b</hamur-defer></hamur-defer><hamur-defer id="hamur-d2">c</hamur-defer></main>'
  expect(replaceDeferred(html, 0, "<p>A</p>")).toBe('<main><p>A</p><hamur-defer id="hamur-d2">c</hamur-defer></main>')
  expect(replaceDeferred(html, 1, "B")).toBe(
    '<main><hamur-defer id="hamur-d0"><p>a</p>B</hamur-defer><hamur-defer id="hamur-d2">c</hamur-defer></main>',
  )
  expect(replaceDeferred(html, 2, "C")).toBe(
    '<main><hamur-defer id="hamur-d0"><p>a</p><hamur-defer id="hamur-d1">b</hamur-defer></hamur-defer>C</main>',
  )
  expect(replaceDeferred(html, 3, "D")).toBe(html)
})

test("swapScript writes the template and one script with the nonce, defining self.__hamur_swap only when asked", () => {
  expect(swapScript(4, "<p>v</p>", "n")).toBe(
    '<template data-hamur-defer="hamur-d4"><p>v</p></template><script nonce="n">self.__hamur_swap("hamur-d4")</script>',
  )
  expect(swapScript(0, "", undefined, true)).toMatch(
    /^<template data-hamur-defer="hamur-d0"><\/template><script>self\.__hamur_swap=function\(i\)\{.*\};self\.__hamur_swap\("hamur-d0"\)<\/script>$/,
  )
})

test("a stylesheet with text in subresources.inline is a <style data-hamur-href> in the place of its link, with data-hamur-css where the link has it and the nonce", () => {
  const inline = { "/_hamur/app.css": "a{b:c}", "/_hamur/route.css": "p{q:r}</style><script>x</script>" }
  expect(
    assetTags(assets, N, { inline, integrity: { "/_hamur/app.css": "sha384-Y3Nz" }, crossOrigin: "anonymous" }),
  ).toEqual([
    `<style data-hamur-href="/_hamur/app.css" nonce="${N}">a{b:c}</style>`,
    `<style data-hamur-href="/_hamur/route.css" data-hamur-css nonce="${N}">p{q:r}<\\/style><script>x</script></style>`,
  ])
  expect(assetTags(assets, undefined, { inline: { "/_hamur/route.css": "p{q:r}" } })).toEqual([
    `<link rel="stylesheet" href="/_hamur/app.css">`,
    `<style data-hamur-href="/_hamur/route.css" data-hamur-css>p{q:r}</style>`,
  ])
})

test("startTriggerText calls the build's function with the app's start global, the entry and the base, each escaped for a script; startTriggerScript carries the nonce", () => {
  expect(startTriggerText("function t(){}", "/_hamur/e.js", "/docs/")).toBe(
    '(function t(){})("__hamur_start","/_hamur/e.js","/docs/",null,[])',
  )
  expect(startTriggerText("function t(){}", "/x</script>.js", "/", "shop")).toBe(
    '(function t(){})("__shop_start","/x\\u003c/script>.js","/",null,[])',
  )
  expect(startTriggerScript("x()", N)).toBe(`<script nonce="${N}">x()</script>`)
  expect(startTriggerScript("x()")).toBe("<script>x()</script>")
})

test("startTriggerText passes the chunk graph's URL last, after crossorigin or null in its place; startTriggerScript writes the render keys as data-hamur-render", () => {
  expect(startTriggerText("function t(){}", "/_hamur/e.js", "/", undefined, undefined, [], false, "/_hamur/g.js")).toBe(
    '(function t(){})("__hamur_start","/_hamur/e.js","/",null,[],null,"/_hamur/g.js")',
  )
  expect(
    startTriggerText("function t(){}", "/_hamur/e.js", "/", undefined, undefined, [], "anonymous", "/_hamur/g.js"),
  ).toBe('(function t(){})("__hamur_start","/_hamur/e.js","/",null,[],"anonymous","/_hamur/g.js")')
  expect(startTriggerScript("x()", N, ["guides", "app:root", "layout:default"])).toBe(
    `<script nonce="${N}" data-hamur-render="[&quot;guides&quot;,&quot;app:root&quot;,&quot;layout:default&quot;]">x()</script>`,
  )
  expect(startTriggerScript("x()", undefined, [])).toBe("<script>x()</script>")
})

test("startTriggerText gives an app other than the default one its root's id, so the trigger listens inside that root only", () => {
  expect(startTriggerText("function t(){}", "/e.js", "/", "shop", "__shop")).toBe(
    '(function t(){})("__shop_start","/e.js","/","__shop",[])',
  )
  expect(startTriggerText("function t(){}", "/e.js", "/", "hamur", "__hamur")).toBe(
    '(function t(){})("__hamur_start","/e.js","/",null,[])',
  )
})

test("startTriggerText passes the files to preload, escaped for a script, and app.crossOrigin when it is set", () => {
  const files = [{ url: "/e.js", integrity: "sha384-ZQ==" }, { url: "/a</script>.js" }]
  expect(startTriggerText("function t(){}", "/e.js", "/", "hamur", undefined, files, "use-credentials")).toBe(
    '(function t(){})("__hamur_start","/e.js","/",null,[{"url":"/e.js","integrity":"sha384-ZQ=="},{"url":"/a\\u003c/script>.js"}],"use-credentials")',
  )
  expect(startTriggerText("function t(){}", "/e.js", "/", "hamur", undefined, files.slice(0, 1), false)).toBe(
    '(function t(){})("__hamur_start","/e.js","/",null,[{"url":"/e.js","integrity":"sha384-ZQ=="}])',
  )
})

test("preload links follow first use and keep only nonce-free build chunks", () => {
  const urls = ["/one?a&b", "/two"]
  const preloads = new Map<string, string>(urls.map((url) => [url, ""]))
  const options = { integrity: { "/two": "sha384-two" }, crossOrigin: "anonymous" as const }
  for (const nonce of [N, undefined, "another", undefined]) {
    for (const order of [urls, ["/two", "", "/other", ...urls], ["/two"]]) {
      expect(modulePreloads(order, nonce, { ...options, preloads })).toBe(modulePreloads(order, nonce, options))
    }
  }
  expect([...preloads.keys()]).toEqual(urls)
  for (const [url, link] of preloads) expect(link).toBe(modulePreloads([url], undefined, options))
})
