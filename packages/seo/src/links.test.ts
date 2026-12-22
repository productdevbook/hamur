import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  addPublicAssets,
  defineModule,
  emitPublicAsset,
  type HamurContext,
  type PrerenderPage,
  type PrerenderRun,
} from "hamur/kit"
import { addBuildLogSink, type LogRecord } from "../../hamur/src/log/index.ts"
import { buildFixture, writeDoorFiles } from "../../../tests/utils/app.ts"
import seo from "./index.ts"
import { createLinkChecker } from "./links/check.ts"
import { probe, probeAll } from "./links/external.ts"
import { resolveLinkChecker, type ResolvedLinkChecker } from "./links/options.ts"
import { scanPage, srcsetUrls } from "./links/scan.ts"

const options = (over: Partial<ResolvedLinkChecker> = {}): ResolvedLinkChecker => ({
  failOnError: false,
  external: false,
  report: [],
  exclude: [],
  rules: {},
  ...over,
})

function context(
  over: {
    trailingSlash?: string
    baseURL?: string
    routeRules?: Record<string, unknown>
    buildDir?: string
    url?: string
    preset?: string
    image?: Record<string, unknown>
  } = {},
): HamurContext {
  return {
    options: {
      app: {
        baseURL: over.baseURL ?? "/",
        trailingSlash: over.trailingSlash ?? "ignore",
        caseSensitive: true,
        buildAssetsDir: "/_hamur/",
      },
      site: { url: over.url ?? "https://example.com" },
      buildDir: over.buildDir ?? tmpdir(),
      preset: over.preset ?? "bun",
      modules: over.image ? [{ "~use": { meta: { name: "image" } }, options: over.image }] : [],
    },
    routeRules: over.routeRules ?? {},
  } as unknown as HamurContext
}

const html = (path: string, body: string, status = 200, headers: Record<string, string> = {}): PrerenderPage => ({
  path,
  status,
  headers: new Headers({ "content-type": "text/html; charset=utf-8", ...headers }),
  body,
  links: [],
  prerenderRoutes: () => {},
})

const run = (over: Partial<PrerenderRun> = {}): PrerenderRun => ({
  checkOnly: false,
  checkNext: false,
  failed: [],
  exists: async () => true,
  linksReported: false,
  ...over,
})

let removers: Array<() => void> = []
function captured(): string[] {
  const lines: string[] = []
  removers.push(
    addBuildLogSink({ write: (record: LogRecord) => void lines.push(`[${record.bindings.name}] ${record.msg}`) }),
  )
  return lines
}
afterEach(() => {
  for (const remove of removers) remove()
  removers = []
})

async function check(
  pages: PrerenderPage[],
  over: Partial<ResolvedLinkChecker> = {},
  ctx = context(),
  result: Partial<PrerenderRun> = {},
): Promise<string> {
  const lines = captured()
  const checker = createLinkChecker(ctx, options(over))
  for (const page of pages) checker.page(page)
  await checker.done([], run(result))
  return lines.join("\n")
}

describe("scanPage", () => {
  test("reads each href with its text, label, title and image alt, and every id and <a name>", () => {
    const scan = scanPage(
      `<h1 id="top-h">T</h1><a href="/a">Text</a><a href="/b"><img src="x.png" alt="Logo"></a><a href="/c"><img src="x.png" alt=""></a><a href="/d" aria-label="D"></a><a href="/e" title="E"></a><a href="/f" aria-labelledby="x"></a><a name="anchor">n</a><a href=/g>&amp;&nbsp;</a><!-- <a href="/no">x</a> --><script>"<a href='/no2'>x</a>"</script>`,
    )
    expect(scan.links).toEqual([
      { href: "/a", named: true },
      { href: "/b", named: true },
      { href: "/c", named: false },
      { href: "/d", named: true },
      { href: "/e", named: true },
      { href: "/f", named: true },
      { href: "/g", named: true },
    ])
    expect([...scan.ids].sort()).toEqual(["anchor", "top-h"])
  })

  test("an anchor without href is not a link, and an unclosed anchor ends at the next one", () => {
    expect(scanPage(`<a name="x">x</a><a href="/a">A<a href="/b">B`).links).toEqual([
      { href: "/a", named: true },
      { href: "/b", named: true },
    ])
  })

  test("an href is decoded and keeps its white space", () => {
    expect(scanPage(`<a href=" /a?x=1&amp;y=2 ">A</a>`).links[0]!.href).toBe(" /a?x=1&y=2 ")
  })
})

describe("the files a page loads", () => {
  const shown = (html: string) =>
    scanPage(html).assets.map(({ element, attribute, url }) => `${element} ${attribute} ${url}`)

  test("each element and attribute that loads a file is read, in document order", () => {
    expect(
      shown(
        `<link rel="stylesheet" href="/a.css"><link rel="shortcut icon" href="/a.ico"><link rel="apple-touch-icon" href="/t.png"><link rel="manifest" href="/m.webmanifest"><link rel="modulepreload" href="/m.js"><link rel="preload" as="image" href="/h.png" imageSrcSet="/h.png 1x, /h2.png 2x"><img src="/i.png" srcSet="/i-1.png 640w, /i-2.png 1280w"><picture><source srcset="/s.webp"></picture><video src="/v.mp4" poster="/p.jpg"><source src="/v.webm"><track src="/v.vtt"></video><audio src="/a.mp3"></audio><input type="IMAGE" src="/b.png"><script type="module" src="/x.js"></script>`,
      ),
    ).toEqual([
      "link href /a.css",
      "link href /a.ico",
      "link href /t.png",
      "link href /m.webmanifest",
      "link href /m.js",
      "link href /h.png",
      "link imagesrcset /h.png",
      "link imagesrcset /h2.png",
      "img src /i.png",
      "img srcset /i-1.png",
      "img srcset /i-2.png",
      "source srcset /s.webp",
      "video src /v.mp4",
      "video poster /p.jpg",
      "source src /v.webm",
      "track src /v.vtt",
      "audio src /a.mp3",
      "input src /b.png",
      "script src /x.js",
    ])
  })

  test("what loads no file is not read, nor is the text of a script or a comment", () => {
    expect(
      shown(
        `<link rel="canonical" href="/a"><link rel="alternate" href="/feed.xml"><meta property="og:image" content="/o.png"><iframe src="/f"></iframe><object data="/o"></object><input src="/n.png"><img src=""><img alt=""><script>document.write('<img src="/w.png">')</script><!-- <img src="/c.png"> -->`,
      ),
    ).toEqual([])
  })

  test("a srcset is split at its candidates, not at a comma of a URL", () => {
    expect(srcsetUrls(" /a.png 1x ,/b,c.png 2x, data:image/png;base64,AA== 3x,/d.png")).toEqual([
      "/a.png",
      "/b,c.png",
      "data:image/png;base64,AA==",
      "/d.png",
    ])
    expect(srcsetUrls("/a.png, /b.png 100w (x, y), /c.png")).toEqual(["/a.png", "/b.png", "/c.png"])
    expect(srcsetUrls(" , ")).toEqual([])
  })
})

describe("resolveLinkChecker", () => {
  test("true and undefined give the defaults, false turns it off", () => {
    const defaults = { failOnError: false, external: false, report: [], exclude: [], rules: {} }
    expect(resolveLinkChecker(undefined)).toEqual(defaults)
    expect(resolveLinkChecker(true)).toEqual(defaults)
    expect(resolveLinkChecker(false)).toBeUndefined()
    expect(resolveLinkChecker({ failOnError: true, rules: { broken: "warning", uppercase: false } })).toEqual({
      ...defaults,
      failOnError: true,
      rules: { broken: "warning", uppercase: false },
    })
  })

  test("a wrong value fails with the key's message", () => {
    expect(() => resolveLinkChecker("yes")).toThrow('seo.linkChecker must be a boolean or an object (got "yes")')
    expect(() => resolveLinkChecker({ nope: 1 })).toThrow("seo.linkChecker.nope is not an option")
    expect(() => resolveLinkChecker({ report: ["pdf"] })).toThrow(
      'seo.linkChecker.report[0] must be "json", "markdown" or "html" (got "pdf")',
    )
    expect(() => resolveLinkChecker({ rules: { nope: "error" } })).toThrow(
      "seo.linkChecker.rules.nope is not a link rule (have: broken, missing-anchor, redirect,",
    )
    expect(() => resolveLinkChecker({ rules: { broken: "off" } })).toThrow(
      'seo.linkChecker.rules.broken must be "error", "warning" or false (got "off")',
    )
    expect(() => resolveLinkChecker({ exclude: ["a"] })).toThrow(
      'seo.linkChecker.exclude[0] must be a route rule pattern starting with "/"',
    )
  })
})

describe("rules", () => {
  test("broken: an answer of 400 or more and a path no route matches", async () => {
    const out = await check([html("/a", '<a href="/missing">x</a>')], {}, context(), {
      failed: [{ path: "/missing", status: 404, from: "/a" }],
    })
    expect(out).toContain("error    broken            link to /missing answers 404")
    const none = await check([html("/a", '<a href="/nowhere">y</a>')], {}, context(), { exists: async () => false })
    expect(none).toContain("error    broken            link to /nowhere matches no route")
  })

  test("missing-anchor: a fragment no id holds, on another page and on the page itself; # and #top pass", async () => {
    const out = await check([
      html(
        "/a",
        '<a href="/b#nope">b</a><a href="#nope">self</a><a href="#">t</a><a href="#top">t</a><a href="/b#here">ok</a>',
      ),
      html("/b", '<h1 id="here">B</h1>'),
    ])
    expect(out).toContain('warning  missing-anchor    link to /b#nope: /b has no element with id "nope"')
    expect(out).toContain('link to #nope: /a has no element with id "nope"')
    expect(out).not.toContain("#here")
    expect(out).toContain("2 findings on 1 page")
  })

  test("redirect: a redirect answer and a redirect route rule", async () => {
    const out = await check(
      [html("/a", '<a href="/old">o</a><a href="/rule">r</a>'), html("/old", "", 301, { location: "/new" })],
      {},
      context({ routeRules: { "/rule": { redirect: "/target" } } }),
    )
    expect(out).toContain("warning  redirect          link to /old redirects to /new; link to /new")
    expect(out).toContain("link to /rule redirects to /target; link to /target")
  })

  test("trailing-slash: follows app.trailingSlash", async () => {
    const ignore = await check([html("/a", '<a href="/about/">x</a><a href="/">h</a>')])
    expect(ignore).toContain('link to /about/ does not follow app.trailingSlash "ignore"; write /about')
    expect(ignore).toContain("1 finding on 1 page")
    const always = await check(
      [html("/a/", '<a href="/about">x</a><a href="/about/">y</a><a href="/logo.png">z</a><a id="s" href="#s">s</a>')],
      {},
      context({ trailingSlash: "always" }),
    )
    expect(always).toContain('link to /about does not follow app.trailingSlash "always"; write /about/')
    expect(always).toContain("1 finding on 1 page")
  })

  test("absolute-site-url: an absolute href on the site URL's origin", async () => {
    const out = await check([html("/a", '<a href="https://example.com/a">x</a><a href="https://other.test/a">y</a>')])
    expect(out).toContain("warning  absolute-site-url link to https://example.com/a is absolute on site.url; write /a")
    expect(out).toContain("1 finding on 1 page")
  })

  test("javascript-href: an error", async () => {
    const out = await check([html("/a", '<a href="javascript:x()">run</a>')])
    expect(out).toContain('error    javascript-href   link href "javascript:x()" runs script; use a button')
  })

  test("empty-text: no text, aria-label, title or image alt", async () => {
    const out = await check([
      html(
        "/a",
        '<a href="/b"></a><a href="/c"><img src="x" alt=""></a><a href="/d"><img src="x" alt="D"></a><a href="/e" aria-label="E"></a>',
      ),
      html("/b", ""),
      html("/c", ""),
      html("/d", ""),
      html("/e", ""),
    ])
    expect(out).toContain("warning  empty-text        link to /b has no text, aria-label or image alt")
    expect(out).toContain("link to /c has no text")
    expect(out).toContain("2 findings on 1 page")
  })

  test("double-slash, uppercase and whitespace", async () => {
    const out = await check([
      html(
        "/a",
        '<a href="/x//y">d</a><a href="/About">u</a><a href=" /w">w</a><a href="/p q">p</a><a href="/%C3%A7">enc</a>',
      ),
    ])
    expect(out).toContain("warning  double-slash      link to /x//y has a double slash in its path")
    expect(out).toContain("warning  uppercase         link to /About has upper-case letters in its path")
    expect(out).toContain('warning  whitespace        link href " /w" holds white space')
    expect(out).toContain('link href "/p q" holds white space')
    expect(out).not.toContain("%C3")
  })

  test("a rule set to false is off, a level can change, exclude skips a link path", async () => {
    const pages = [html("/a", '<a href="/About">u</a><a href="/Skip/x">s</a><a href="javascript:x()">j</a>')]
    const out = await check(pages, { rules: { uppercase: false, "javascript-href": "warning" }, exclude: ["/Skip/**"] })
    expect(out).not.toContain("uppercase")
    expect(out).not.toContain("/Skip")
    expect(out).toContain("warning  javascript-href")
  })

  test("a param route the prerender did not render is not broken", async () => {
    const out = await check([html("/a", '<a href="/blog/x">x</a>')], {}, context(), {
      exists: async (path) => path === "/blog/x",
    })
    expect(out).toBe("")
  })

  test("findings follow the link order of a page, pages follow the path order", async () => {
    const out = await check([
      html("/b", '<a href="javascript:y()">y</a>'),
      html("/a", '<a href="/b#nope">b</a><a href="javascript:x()">x</a>'),
    ])
    expect(out.indexOf("  /a")).toBeLessThan(out.indexOf("  /b"))
    expect(out.indexOf("missing-anchor")).toBeLessThan(out.indexOf("javascript-href"))
  })

  test("with a --check-links pass next the module waits; in the pass with no finding it says so", async () => {
    const lines = captured()
    const checker = createLinkChecker(context(), options())
    checker.page(html("/a", '<a href="javascript:x()">x</a>'))
    const first = run({ checkNext: true })
    await checker.done([], first)
    expect(lines).toEqual([])
    expect(first.linksReported).toBe(false)
    checker.page(html("/a", "<p>ok</p>"))
    const second = run({ checkOnly: true })
    await checker.done([], second)
    expect(lines.join("\n")).toBe("[seo] link checker: no findings on 1 page")
    expect(second.linksReported).toBe(true)
  })

  test("a page that is not 2xx HTML is not read", async () => {
    const out = await check([
      html("/a", '<a href="javascript:x()">x</a>', 301, { location: "/b" }),
      {
        ...html("/data.json", '<a href="javascript:x()">x</a>'),
        headers: new Headers({ "content-type": "application/json" }),
      },
    ])
    expect(out).toBe("")
  })
})

describe("broken-asset", () => {
  const missing = { exists: async (_path: string, options?: { pages?: boolean }) => options?.pages !== false }

  test("a file that is not there is an error, once per page, element, attribute and URL", async () => {
    const out = await check(
      [
        html(
          "/blog/a",
          '<img src="/missing.png" srcset="/missing-2x.png 2x"><img src="/missing.png"><video poster="p.jpg" src="/v.mp4?x=1"></video>',
        ),
      ],
      {},
      context(),
      missing,
    )
    expect(out).toContain("4 findings on 1 page")
    expect(out).toContain("error    broken-asset      img src /missing.png is no file of the build and no server route")
    expect(out).toContain("img srcset /missing-2x.png is no file")
    expect(out).toContain("video src /v.mp4 is no file")
    expect(out).toContain("video poster /blog/p.jpg is no file")
  })

  test("a path something answers is not a finding, one the server answered with 404 is", async () => {
    expect(await check([html("/a", '<img src="/there.png">')])).toBe("")
    const out = await check([html("/a", '<img src="/old.png">')], {}, context(), {
      failed: [{ path: "/old.png", status: 404 }],
    })
    expect(out).toContain("error    broken-asset      img src /old.png answers 404")
  })

  test("data:, blob:, the build's own files and the images made at request time are not looked up", async () => {
    const asked: string[] = []
    const ctx = context({ baseURL: "/docs/" })
    ctx.options.app.buildAssetsDir = "/assets/"
    const out = await check(
      [
        html(
          "/a",
          '<img src="data:image/png;base64,AA=="><img src="blob:x"><script src="/docs/assets/a.js"></script><img src="/docs/_hamur/image/w_1/a.png.webp"><img src="/outside.png"><img src="/docs/in.png">',
        ),
      ],
      {},
      ctx,
      { exists: async (path) => (asked.push(path), false) },
    )
    expect(asked).toEqual(["/in.png"])
    expect(out).toContain("img src /docs/in.png is no file")
  })

  test("an image address a platform answers is no error, and the image it names is looked up", async () => {
    const addresses = (image: string) => [
      `/_vercel/image?url=${encodeURIComponent(`/app/${image}`)}&w=640&q=75`,
      `/.netlify/images?url=${encodeURIComponent(`/app/${image}`)}&w=640`,
      `/cdn-cgi/image/width=640,format=auto/app/${image}`,
      `/_amplify/image?url=${encodeURIComponent(`/app/${image}`)}&w=640&q=75`,
    ]
    for (const baseURL of ["/", "/app/"])
      for (const [index, address] of addresses("a.jpg").entries()) {
        const asked: string[] = []
        const page = html("/a", `<img src="${address.replace(/&/g, "&amp;")}">`)
        const look = (there: boolean) => ({ exists: async (path: string) => (asked.push(path), there) })
        expect(await check([page], {}, context({ baseURL }), look(true))).toBe("")
        expect(asked).toEqual([baseURL === "/" ? "/app/a.jpg" : "/a.jpg"])
        const out = await check([page], {}, context({ baseURL }), look(false))
        expect([index, out.includes("img src /app/a.jpg is no file")]).toEqual([index, true])
      }
  })

  test("a platform address whose source is not in it, or is remote, is no error", async () => {
    const body = [
      "/_vercel/insights/script.js",
      "/_vercel/image?w=640",
      "/.netlify/images?url=a.jpg",
      "/cdn-cgi/image/width=640/https://x.test/a.jpg?x=1",
      "/cdn-cgi/image/width=640",
    ]
      .map((src) => `<img src="${src}" alt="">`)
      .join("")
    const links = '<a href="/cdn-cgi/image/width=9/a.jpg">a</a>'
    const result = { exists: async () => false, failed: [{ path: "/cdn-cgi/image/width=9/a.jpg", status: 404 }] }
    expect(await check([html("/a", body + links)], {}, context(), result)).toBe("")
  })

  test("an image provider that answers on the site is no error below its origin, one elsewhere changes nothing", async () => {
    const page = [html("/a", '<img src="/ipx/w_640/a.jpg"><img src="/b.jpg">')]
    for (const origin of ["https://example.com/ipx/", "/ipx"]) {
      const image = { provider: "ipx", providers: { ipx: { options: { origin } } } }
      const out = await check(page, {}, context({ image }), missing)
      expect(out).toContain("1 finding on 1 page")
      expect(out).toContain("img src /b.jpg is no file")
    }
    const image = { providers: { ipx: { options: { origin: "https://ipx.test" } } } }
    expect(await check(page, {}, context({ image }), missing)).toContain("2 findings on 1 page")
  })

  test("with a provider that answers anywhere on the site only images are passed", async () => {
    const page = [html("/a", '<img src="/media/a.jpg?w=640"><script src="/x.js"></script>')]
    for (const image of [
      { provider: "glide" },
      { presets: { hero: { provider: "umbraco" } } },
      { provider: "own", providers: { own: { provider: "./own.ts" } } },
      { providers: { imgix: { options: { origin: "https://example.com" } } } },
    ]) {
      const out = await check(page, {}, context({ image }), missing)
      expect(out).toContain("1 finding on 1 page")
      expect(out).toContain("script src /x.js is no file")
    }
    for (const provider of ["fastly", "imgix", "vercel"])
      expect(await check(page, {}, context({ image: { provider } }), missing)).toContain("2 findings on 1 page")
  })

  test("a CDN below the origin of site.url is the CDN, not a path of the app", async () => {
    const ctx = context()
    ctx.options.app.cdnURL = "https://example.com/static/"
    const body = [
      '<script src="https://example.com/static/_hamur/entry.js"></script>',
      '<link rel="stylesheet" href="/static/_hamur/entry.css">',
      '<img src="https://example.com/static/logo.png">',
      '<a href="https://example.com/static/a.pdf">a</a>',
      '<img src="/c.png">',
    ].join("")
    const out = await check([html("/a", body)], {}, ctx, { exists: async () => false })
    expect(out).toContain("1 finding on 1 page")
    expect(out).toContain("img src /c.png is no file")
  })

  test("a CDN at the root of site.url leaves the paths of the app to the lookup", async () => {
    const ctx = context()
    ctx.options.app.cdnURL = "https://example.com/"
    const body = '<script src="https://example.com/_hamur/entry.js"></script><img src="https://example.com/c.png">'
    const out = await check([html("/a", body)], {}, ctx, missing)
    expect(out).toContain("1 finding on 1 page")
    expect(out).toContain("img src /c.png is no file")
  })

  test("the answer to a path without its query is not the answer to the file with one", async () => {
    const failed = [{ path: "/api/thumb", status: 400 }]
    const page = (src: string) => [html("/a", `<img src="${src}">`)]
    expect(await check(page("/api/thumb?src=a.png"), {}, context(), { failed })).toBe("")
    expect(await check(page("/api/thumb"), {}, context(), { failed })).toContain("img src /api/thumb answers 400")
  })

  test("on a static preset the message names no server route", async () => {
    const out = await check([html("/a", '<img src="/x.png">')], {}, context({ preset: "static" }), missing)
    expect(out).toContain("img src /x.png is no file of the build")
    expect(out).not.toContain("server route")
  })

  test("a URL on the origin of site.url is looked up as a path, without the rules of links", async () => {
    const out = await check([html("/a", '<img src="https://example.com/A//b.png">')], {}, context(), missing)
    expect(out).toContain("img src /A//b.png is no file")
    expect(out).toContain("1 finding on 1 page")
  })

  test("exclude, a level and false apply", async () => {
    const pages = [html("/a", '<img src="/cdn/x.png"><img src="/y.png">')]
    const out = await check(pages, { exclude: ["/cdn/**"], rules: { "broken-asset": "warning" } }, context(), missing)
    expect(out).toContain("warning  broken-asset      img src /y.png is no file")
    expect(out).toContain("1 finding on 1 page")
    expect(await check(pages, { rules: { "broken-asset": false } }, context(), missing)).toBe("")
  })
})

describe("external links", () => {
  const real = globalThis.fetch
  afterEach(() => {
    globalThis.fetch = real
  })

  test("none is fetched unless external is true", async () => {
    const calls: string[] = []
    globalThis.fetch = ((url: string) => void calls.push(String(url))) as unknown as typeof fetch
    await check([html("/a", '<a href="https://x.test/a">x</a>')])
    expect(calls).toEqual([])
  })

  test("a distinct URL is asked once with HEAD and the checker's user agent; a 404 is external-broken", async () => {
    const calls: Array<{ url: string; method: string; agent: string | null }> = []
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url: String(url), method: String(init.method), agent: new Headers(init.headers).get("user-agent") })
      return new Response(null, { status: String(url).endsWith("/gone") ? 404 : 200 })
    }) as unknown as typeof fetch
    const out = await check(
      [
        html("/a", '<a href="https://x.test/gone">1</a><a href="https://x.test/ok">2</a>'),
        html("/b", '<a href="https://x.test/gone#frag">3</a>'),
      ],
      { external: true },
    )
    expect(calls.map((call) => `${call.method} ${call.url}`).sort()).toEqual([
      "HEAD https://x.test/gone",
      "HEAD https://x.test/ok",
    ])
    expect(calls[0]!.agent).toBe("hamur-link-checker")
    expect(out).toContain("warning  external-broken   external link https://x.test/gone answered 404")
    expect(out).toContain("2 findings on 2 pages")
  })

  test("a file of another origin is asked only with external, and a file of the build on app.cdnURL never", async () => {
    const calls: string[] = []
    globalThis.fetch = (async (url: string) => {
      calls.push(String(url))
      return new Response(null, { status: 404 })
    }) as unknown as typeof fetch
    const page = html(
      "/a",
      '<a href="https://x.test/a.png">a</a><img src="https://x.test/a.png"><script src="https://cdn.test/v1/_hamur/a.js"></script>',
    )
    const ctx = context()
    ctx.options.app.cdnURL = "https://cdn.test/v1/"
    expect(await check([page], {}, ctx)).toBe("")
    expect(calls).toEqual([])
    const out = await check([page], { external: true }, ctx)
    expect(calls).toEqual(["https://x.test/a.png"])
    expect(out).toContain("warning  external-broken   external link https://x.test/a.png answered 404")
    expect(out).toContain("warning  external-broken   external img src https://x.test/a.png answered 404")
  })

  test("a 405 is asked again with GET, a failure reports its reason, a timeout says no answer in 5 s", async () => {
    const methods: string[] = []
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      methods.push(`${init.method} ${url}`)
      if (String(url).endsWith("/slow")) throw new DOMException("timed out", "TimeoutError")
      if (String(url).endsWith("/down")) throw new Error("connection refused")
      return new Response(null, { status: init.method === "HEAD" ? 405 : 200 })
    }) as unknown as typeof fetch
    expect(await probe("https://x.test/ok")).toBeUndefined()
    expect(methods).toEqual(["HEAD https://x.test/ok", "GET https://x.test/ok"])
    expect(await probe("https://x.test/slow")).toBe("failed: no answer in 5 s")
    expect(await probe("https://x.test/down")).toBe("failed: connection refused")
  })

  test("at most 8 requests are open at once", async () => {
    let open = 0
    let peak = 0
    globalThis.fetch = (async () => {
      peak = Math.max(peak, ++open)
      await Bun.sleep(5)
      open--
      return new Response(null, { status: 200 })
    }) as unknown as typeof fetch
    await probeAll(Array.from({ length: 30 }, (_, index) => `https://x.test/${index}`))
    expect(peak).toBe(8)
  })
})

describe("failOnError and reports", () => {
  test("an error finding fails after the output is written, naming the count", async () => {
    const lines = captured()
    const checker = createLinkChecker(context(), options({ failOnError: true }))
    checker.page(html("/a", '<a href="javascript:x()">x</a><a href="javascript:y()">y</a>'))
    await expect(checker.done([], run())).rejects.toThrow(
      "[seo] link checker found 2 errors (seo.linkChecker.failOnError)",
    )
    expect(lines.join("\n")).toContain("2 findings on 1 page")
  })

  test("a warning does not fail", async () => {
    const checker = createLinkChecker(context(), options({ failOnError: true }))
    checker.page(html("/a", '<a href="/About">x</a>'))
    await checker.done([], run())
  })

  test("report writes the three files under <buildDir>/reports with the finding fields", async () => {
    const buildDir = await mkdtemp(join(tmpdir(), "seo-links-"))
    try {
      await check(
        [html("/a", '<a href="javascript:x()">x | y</a><a href="/About">u</a>')],
        { report: ["json", "markdown", "html"] },
        context({ buildDir }),
      )
      expect((await readdir(join(buildDir, "reports"))).sort()).toEqual([
        "link-checker.html",
        "link-checker.json",
        "link-checker.md",
      ])
      const json = JSON.parse(await readFile(join(buildDir, "reports/link-checker.json"), "utf8"))
      expect(json).toEqual({
        pages: 1,
        findings: [
          {
            page: "/a",
            rule: "javascript-href",
            level: "error",
            link: "javascript:x()",
            message: 'link href "javascript:x()" runs script; use a button',
          },
          {
            page: "/a",
            rule: "uppercase",
            level: "warning",
            link: "/About",
            message: "link to /About has upper-case letters in its path",
          },
        ],
      })
      const markdown = await readFile(join(buildDir, "reports/link-checker.md"), "utf8")
      expect(markdown).toContain("| Page | Level | Rule | Link | Message |")
      expect(markdown).toContain("| /a | error | javascript-href | javascript:x() |")
      const page = await readFile(join(buildDir, "reports/link-checker.html"), "utf8")
      expect(page).toContain("<td>javascript-href</td>")
      expect(page).not.toContain("<script")
    } finally {
      await rm(buildDir, { recursive: true, force: true })
    }
  })
})

describe("tests/fixtures/seo-links on the static preset", () => {
  const FINDINGS = [
    "error    javascript-href",
    "missing-anchor",
    "redirect",
    "link to /b#nope",
    "link to /old redirects to /b; link to /b",
    'link href "javascript:x()"',
  ]

  test("hamur generate prints the three findings grouped under /a and succeeds", async () => {
    const lines = captured()
    const fixture = await buildFixture("seo-links", { preset: "static" })
    try {
      const out = lines.filter((line) => line.startsWith("[seo]")).join("\n")
      expect(out).toContain("[seo] HAMUR_W6410 link checker: 3 findings on 1 page\n  /a\n")
      for (const part of FINDINGS) expect(out).toContain(part)
      expect(out.split("\n").filter((line) => line.startsWith("    ")).length).toBe(3)
    } finally {
      await fixture.close()
    }
  }, 120_000)

  test("failOnError makes an error finding fail the build with its message", async () => {
    await expect(
      buildFixture("seo-links", { preset: "static", config: { use: [seo({ linkChecker: { failOnError: true } })] } }),
    ).rejects.toThrow("[seo] link checker found 1 error (seo.linkChecker.failOnError)")
  }, 120_000)

  test("linkChecker: false prints nothing", async () => {
    const lines = captured()
    const fixture = await buildFixture("seo-links", {
      preset: "static",
      config: { use: [seo({ linkChecker: false })] },
    })
    try {
      expect(lines.filter((line) => line.includes("link checker"))).toEqual([])
    } finally {
      await fixture.close()
    }
  }, 120_000)

  test("reports go to .hamur/reports, nothing to .output", async () => {
    const fixture = await buildFixture("seo-links", {
      preset: "static",
      config: { use: [seo({ linkChecker: { report: ["json", "markdown", "html"] } })] },
    })
    try {
      expect((await readdir(join(fixture.root, ".hamur/reports"))).sort()).toEqual([
        "link-checker.html",
        "link-checker.json",
        "link-checker.md",
      ])
      const json = JSON.parse(await readFile(join(fixture.root, ".hamur/reports/link-checker.json"), "utf8")) as {
        pages: number
        findings: Array<{ rule: string }>
      }
      expect(json.findings.map((finding) => finding.rule).sort()).toEqual([
        "javascript-href",
        "missing-anchor",
        "redirect",
      ])
      const written = (await readdir(join(fixture.root, ".output"), { recursive: true })).map(String)
      expect(written.filter((name) => name.includes("link-checker"))).toEqual([])
    } finally {
      await fixture.close()
    }
  }, 120_000)

  const ASSETS_PAGE = `export default (): string => '${[
    "/missing.png",
    "/public.png",
    "/emitted.png",
    "/dir/module.png",
    "/route.png",
    "/api/wild/a.png",
    "/ruled.png",
    "/written.txt",
    "/late.png",
  ]
    .map((src) => `<img src="${src}" alt="">`)
    .join("")}'`

  const emits = defineModule({
    meta: { name: "emits" },
    setup: (_, hamur) => {
      addPublicAssets({ dir: "extra", baseURL: "/dir/" })
      emitPublicAsset("/emitted.png", "x")
      hamur.hooks.hook("prerender:done", () => void emitPublicAsset("/late.png", "x"))
    },
  })

  for (const preset of ["static", "bun"] as const)
    test(`${preset}: only an image nothing answers is broken-asset, beside a [...slug] page and before the module that emits it`, async () => {
      const fixture = await buildFixture("seo-links", {
        preset,
        config: {
          use: [seo({ linkChecker: { report: ["json", "markdown", "html"] } }), emits()],
          app: { manifest: { name: "Links" } },
          routeRules: {
            "/assets": { prerender: true },
            "/written.txt": { prerender: true },
            "/ruled.png": { redirect: "/public.png" },
          },
        },
        prepare: async (root) => {
          await Bun.write(join(root, "app/pages/[...slug].ts"), 'export default (): string => "<h1>any</h1>"')
          await Bun.write(join(root, "app/pages/assets.ts"), ASSETS_PAGE)
          await Bun.write(join(root, "public/public.png"), "x")
          await Bun.write(join(root, "extra/module.png"), "x")
          await writeDoorFiles(root, {
            "GET /route.png": 'export default () => new Response("x")',
            "GET /api/wild/**:rest": 'export default () => new Response("x")',
            "GET /written.txt": 'export default () => new Response("x")',
          })
        },
      })
      try {
        const read = (name: string) => readFile(join(fixture.root, ".hamur/reports", name), "utf8")
        const { findings } = JSON.parse(await read("link-checker.json")) as {
          findings: Array<Record<string, string>>
        }
        // a static output has no server, so a route the prerender did not write answers nothing
        const broken = preset === "static" ? ["/missing.png", "/route.png", "/api/wild/a.png"] : ["/missing.png"]
        const problem = `is no file of the build${preset === "static" ? "" : " and no server route"}`
        expect(findings.filter(({ rule }) => rule === "broken-asset")).toEqual(
          broken.map((link) => ({
            page: "/assets",
            rule: "broken-asset",
            level: "error",
            link,
            message: `img src ${link} ${problem}`,
          })),
        )
        for (const name of ["link-checker.md", "link-checker.html"])
          expect(await read(name)).toContain(`img src /missing.png ${problem}`)
      } finally {
        await fixture.close()
      }
    }, 120_000)

  test("no external link is fetched by default", async () => {
    const real = globalThis.fetch
    const calls: string[] = []
    globalThis.fetch = ((input: unknown, init?: RequestInit) => {
      calls.push(String(input))
      return real(input as string, init)
    }) as typeof fetch
    try {
      const fixture = await buildFixture("seo-links", {
        preset: "static",
        prepare: (root) =>
          Bun.write(
            join(root, "app/pages/ext.ts"),
            `export default () => '<a href="https://external.invalid/x">x</a>';`,
          ).then(() => {}),
      })
      await fixture.close()
    } finally {
      globalThis.fetch = real
    }
    expect(calls.filter((url) => url.includes("external.invalid"))).toEqual([])
  }, 120_000)
})
