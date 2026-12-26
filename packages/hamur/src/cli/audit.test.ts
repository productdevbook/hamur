import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { deflateSync } from "node:zlib"
import { encodeWebp } from "../build/encode-webp.ts"
import type { BuildReport } from "../build/route-report.ts"
import { PERF_RULES, SEO_RULES } from "../shared/audit-rules.ts"
import { run } from "./index.ts"

const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

const LONG = "A description that is comfortably between fifty and one hundred sixty characters long."

function page(
  parts: {
    title?: string
    description?: string
    lang?: boolean
    canonical?: boolean
    body?: string
    head?: string
  } = {},
): string {
  const { title = "T", description = LONG, lang = true, canonical = true, body = "<h1>Hi</h1>", head = "" } = parts
  return `<!doctype html><html${lang ? ' lang="en"' : ""}><head>${title === "" ? "" : `<title>${title}</title>`}${description === "" ? "" : `<meta name="description" content="${description}">`}${canonical ? '<link rel="canonical" href="https://x.test/">' : ""}${head}</head><body>${body}</body></html>`
}

async function site(files: Record<string, string | Uint8Array>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-audit-"))
  roots.push(root)
  for (const [name, text] of Object.entries(files)) {
    const file = join(root, ".output/public", name)
    await mkdir(dirname(file), { recursive: true })
    await writeFile(file, text)
  }
  return root
}

async function hamur(...args: string[]) {
  const out: string[] = []
  const err: string[] = []
  const fetchSpy = spyOn(globalThis, "fetch")
  const writers = { log: console.log, info: console.info, debug: console.debug }
  const code = await run(args, {
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  })
  Object.assign(console, writers)
  const fetched = fetchSpy.mock.calls.length
  fetchSpy.mockRestore()
  return { code, out: out.join("\n"), err: err.join("\n"), fetched }
}

const audit = (root: string, ...flags: string[]) => hamur("audit", root, "--rules", "seo", ...flags)

test("no prerendered HTML exits 1 with the message", async () => {
  const r = await audit(await site({ "404.html": page(), "200.html": page() }))
  expect(r.code).toBe(1)
  expect(r.err).toContain("No prerendered HTML in .output/public; run hamur generate first")
})

test("a clean site prints the count and exits 0, even with --strict", async () => {
  const root = await site({
    "index.html": page({ title: "Home", description: `${LONG} home` }),
    "a/index.html": page({ title: "A", description: `${LONG} a` }),
    "b.html": page({ title: "B", description: `${LONG} b` }),
  })
  const r = await audit(root, "--strict")
  expect(r.out).toBe("hamur audit: 3 pages, 0 findings")
  expect(r.code).toBe(0)
})

test("duplicate titles are one finding at the first page; exit 0, --strict exits 1, --format json has the report as its result, no fetch", async () => {
  const root = await site({
    "a.html": page({ title: "X", description: `${LONG} a` }),
    "b/index.html": page({ title: "X", description: `${LONG} b` }),
  })
  const plain = await audit(root)
  expect(plain.out).toBe('hamur audit: 2 pages, 1 finding\nduplicate title "X" on /a, /b')
  expect(plain.code).toBe(0)
  expect((await audit(root, "--strict")).code).toBe(1)
  const json = await audit(root, "--format", "json")
  const document = JSON.parse(json.out)
  expect(document.result).toEqual({ pages: 2, rules: [...SEO_RULES], urls: 0 })
  expect(document.diagnostics).toMatchObject([
    { severity: "warning", code: "HAMUR_W0242", message: 'duplicate title "X" on /a, /b' },
  ])
  expect(json.fetched).toBe(0)
})

test("every other rule reports its message", async () => {
  const root = await site({
    "index.html": page({
      title: "",
      description: "",
      lang: false,
      canonical: false,
      body: '<img src="/x.png"><img src="/d.png" alt=""><h1>a</h1><h1>b</h1>',
    }),
    "short.html": page({ title: "S", description: "too short" }),
    "dupe-a.html": page({ title: "D1", description: LONG }),
    "dupe-b.html": page({ title: "D2", description: LONG }),
  })
  const r = await audit(root, "--format", "json")
  const found = new Map<string, string>(
    (JSON.parse(r.out).diagnostics as Array<{ code: string; message: string }>).map((d) => [d.code, d.message]),
  )
  expect(found.get("HAMUR_W0240")).toBe("/ has no <title>")
  expect(found.get("HAMUR_W0241")).toBe("/ has no meta description")
  expect(found.get("HAMUR_W0245")).toBe("/ has no <html lang>")
  expect(found.get("HAMUR_W0246")).toBe("/ has no canonical link")
  expect(found.get("HAMUR_W0247")).toBe('/: <img src="/x.png"> has no alt')
  expect(found.get("HAMUR_W0248")).toBe("/ has 2 <h1> elements; a page has one")
  expect(found.get("HAMUR_W0244")).toBe("/short description is 9 characters; keep it between 50 and 160")
  expect(found.get("HAMUR_W0243")).toBe(`duplicate description "${LONG}" on /dupe-a, /dupe-b`)
})

test("the same image without alt twice is one finding everywhere: the heading, the diagnostics, the counts and --strict", async () => {
  const root = await site({ "index.html": page({ body: '<h1>a</h1><img src="/logo.png"><img src="/logo.png">' }) })
  const json = JSON.parse((await audit(root, "--format", "json")).out)
  expect(json.diagnostics).toHaveLength(1)
  expect(json.counts.warnings).toBe(1)
  const strict = await audit(root, "--strict")
  expect(strict.out).toContain("1 finding")
  expect(strict.code).toBe(1)
})

test("a noindex page listed in sitemap.xml is a finding; redirect pages are skipped", async () => {
  const root = await site({
    "index.html": page({ title: "Home" }),
    "hidden.html": page({
      title: "Hidden",
      description: `${LONG} h`,
      head: '<meta name="robots" content="noindex, follow">',
    }),
    "old.html": '<html><head><meta http-equiv="refresh" content="0;url=/"></head></html>',
    "sitemap.xml": "<urlset><url><loc>https://x.test/</loc></url><url><loc>https://x.test/hidden</loc></url></urlset>",
  })
  const r = await audit(root, "--format", "json")
  const document = JSON.parse(r.out)
  expect(document.result).toEqual({ pages: 2, rules: [...SEO_RULES], urls: 0 })
  expect(document.diagnostics).toMatchObject([
    { code: "HAMUR_W0249", message: "/hidden is noindex and listed in sitemap.xml" },
  ])
})

test("what a <template> holds is no heading, image or meta of the page", async () => {
  const template = '<template><h1>x</h1><img src="/t.png"><meta name="robots" content="noindex"></template>'
  const root = await site({
    "index.html": page({ body: `<h1>Hi</h1>${template}` }),
    "sitemap.xml": "<urlset><url><loc>https://x.test/</loc></url></urlset>",
  })
  expect((await audit(root)).out).toBe("hamur audit: 1 page, 0 findings")
})

test("with app.baseURL a sitemap path below it names the page without it", async () => {
  const hidden = (title: string) =>
    page({ title, description: `${LONG} ${title}`, head: '<meta name="robots" content="noindex">' })
  const root = await built(
    {
      "index.html": page({ title: "Home" }),
      "hidden.html": hidden("Hidden"),
      "other.html": hidden("Other"),
      "sitemap.xml":
        "<urlset><url><loc>https://x.test/shop/</loc></url><url><loc>https://x.test/shop/hidden</loc></url><url><loc>https://x.test/other</loc></url></urlset>",
    },
    { baseURL: "/shop/" },
  )
  expect(await found(root, "noindex-in-sitemap")).toEqual(["/hidden is noindex and listed in sitemap.xml"])
})

test("a finding names the source file of the page whose pattern matches its path, from .hamur/routes.json", async () => {
  const root = await site({
    "index.html": page({ title: "Home", description: `${LONG} home` }),
    "blog/hello.html": page({ title: "", description: `${LONG} hello` }),
    "about.html": page({ title: "", description: `${LONG} about` }),
  })
  await mkdir(join(root, ".hamur"), { recursive: true })
  await writeFile(
    join(root, ".hamur/routes.json"),
    JSON.stringify({
      version: 1,
      pages: [
        { name: "index", path: "/", file: "app/pages/index.tsx" },
        { name: "blog-slug", path: "/blog/:slug", file: "app/pages/blog/[slug].tsx" },
      ],
      server: [],
    }),
  )
  const document = JSON.parse((await audit(root, "--format", "json")).out)
  expect(
    (document.diagnostics as Array<{ message: string; file?: string }>).map(({ message, file }) => [message, file]),
  ).toEqual([
    ["/about has no <title>", undefined],
    ["/blog/hello has no <title>", "app/pages/blog/[slug].tsx"],
  ])

  await rm(join(root, ".hamur"), { recursive: true })
  const without = JSON.parse((await audit(root, "--format", "json")).out)
  expect((without.diagnostics as Array<{ file?: string }>).every((d) => d.file === undefined)).toBe(true)
})

test("github writes one ::warning per finding with its code, and agent counts them", async () => {
  const root = await site({
    "a.html": page({ title: "X", description: `${LONG} a` }),
    "b.html": page({ title: "X", description: `${LONG} b`, lang: false }),
  })
  const github = await audit(root, "--format", "github")
  expect(github.err.split("\n").filter((line) => line.startsWith("::warning title=HAMUR_W0245"))).toHaveLength(1)
  expect(github.err.split("\n").filter((line) => line.startsWith("::warning"))).toHaveLength(2)
  const agent = await audit(root, "--format", "agent", "--strict")
  expect(agent.code).toBe(1)
  expect(agent.out.split("\n")[0]).toBe("hamur audit: failed. 2 warnings. 2 pages.")
})

test("hamur seo audit exits 2 and names the command that took its place, whatever its arguments", async () => {
  const root = await site({ "index.html": page() })
  for (const args of [["seo", "audit", root], ["seo", "audit", "--strict"], ["seo"], ["seo", "audit", "--help"]]) {
    const r = await hamur(...args)
    expect(r.code).toBe(2)
    expect(r.err).toContain("HAMUR_E0283 hamur seo audit is replaced by hamur audit --rules seo")
  }
})

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i)
  out.set(data, 8)
  view.setUint32(8 + data.length, Bun.hash.crc32(out.subarray(4, 8 + data.length)))
  return out
}

/** A one-colour RGB PNG; `text` adds a chunk of that many bytes no decoder reads. */
function png(width: number, height: number, text?: number): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header[8] = 8
  header[9] = 2
  return Buffer.concat([
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    ...(text === undefined ? [] : [chunk("tEXt", new Uint8Array(text).fill(97))]),
    chunk("IDAT", new Uint8Array(deflateSync(new Uint8Array((width * 3 + 1) * height)))),
    chunk("IEND", new Uint8Array()),
  ])
}

/** A PNG that its WebP copy makes exactly `saving` bytes smaller. */
async function pngSaving(saving: number, quality?: number): Promise<Uint8Array> {
  const webp = (await encodeWebp(new Bun.Image(png(64, 64)), quality)).length
  return png(64, 64, webp + saving - png(64, 64, 0).length)
}

/** A one-frame 64 px GIF of one colour; a clear code before every two pixels keeps each code at three bits. */
function stillGif(): Uint8Array {
  const codes = [...Array.from({ length: (64 * 64) / 2 }, () => [4, 0, 0]).flat(), 5]
  const data = new Uint8Array(Math.ceil((codes.length * 3) / 8))
  codes.forEach((code, i) => {
    for (let bit = 0; bit < 3; bit++) if (code & (1 << bit)) data[(i * 3 + bit) >> 3]! |= 1 << ((i * 3 + bit) & 7)
  })
  const blocks: Uint8Array[] = []
  for (let at = 0; at < data.length; at += 255) {
    const block = data.subarray(at, at + 255)
    blocks.push(new Uint8Array([block.length]), block)
  }
  const screen = [64, 0, 64, 0, 0x80, 0, 0, 0, 0, 0, 255, 255, 255]
  const frame = [0x2c, 0, 0, 0, 0, 64, 0, 64, 0, 0, 2]
  return Buffer.concat([
    Buffer.from("GIF89a"),
    new Uint8Array([...screen, ...frame]),
    ...blocks,
    new Uint8Array([0, 0x3b]),
  ])
}

type Facts = BuildReport["audit"]

const FACTS: Facts = {
  baseURL: "/",
  buildAssetsDir: "_hamur/",
  origins: ["https://x.test"],
  densities: [1, 2],
  inlineStyles: 0,
  cache: [],
}

/** A site with the report its build writes. */
async function built(
  files: Record<string, string | Uint8Array>,
  facts: Partial<Facts> = {},
  routes: Record<string, number> = {},
): Promise<string> {
  const root = await site(files)
  const report = {
    routes: Object.entries(routes).map(([path, gzip]) => ({ path, firstLoad: { bytes: gzip * 3, gzip, files: [] } })),
    server: [],
    audit: { ...FACTS, ...facts },
  }
  await writeFile(join(root, ".output/report.json"), JSON.stringify(report))
  return root
}

const body = (html: string) => page({ body: html })

async function found(root: string, rules: string, ...flags: string[]): Promise<string[]> {
  const r = await hamur("audit", root, "--rules", rules, "--format", "json", ...flags)
  expect(r.code, r.err).toBe(0)
  return (JSON.parse(r.out).diagnostics as Array<{ message: string }>).map(({ message }) => message)
}

describe("the perf rules", () => {
  test("img-size-missing: each side that is not a positive number, unless the style keeps the room", async () => {
    const root = await built({
      "a.html": body(
        [
          '<img src="/x.png">',
          '<img src="/x.png">',
          '<img src="/h.png" height="10">',
          '<img src="/w.png" width="10" height="0">',
          '<img src="https://y.test/r.png" width="50%" height="10">',
          '<img src="/auto.png" style="width: 100%; height: auto">',
          '<img src="/ok.png" width="10" height="10">',
          '<img src="/px.png" width=" 10px" height="10.5px">',
          '<img src="/ratio.png" style="aspect-ratio:1">',
          '<img src="/style.png" style="width:10px;height:10px">',
          '<img src="data:image/png;base64,AAAA">',
          '<noscript><img src="/n.png"></noscript>',
          '<template><img src="/t.png"></template>',
          '<!-- <img src="/c.png"> -->',
          "<script>const text = '<img src=\"/s.png\">'</script>",
        ].join(""),
      ),
    })
    expect(await found(root, "img-size-missing")).toEqual([
      '/a: <img src="/x.png"> has no width and height; the page shifts when it loads',
      '/a: <img src="/h.png"> has no width; the page shifts when it loads',
      '/a: <img src="/w.png"> has no height; the page shifts when it loads',
      '/a: <img src="https://y.test/r.png"> has no width; the page shifts when it loads',
      '/a: <img src="/auto.png"> has no width and height; the page shifts when it loads',
    ])
  })

  test("a third-party image named only in a srcset is asked too", async () => {
    const root = await built({
      "a.html": body(
        '<img src="data:image/gif;base64,AAAA" srcset="https://y.test/a.png 2x"><picture><source srcset="https://y.test/b.webp"><img src="/x.png"></picture>',
      ),
    })
    const r = await hamur("audit", root, "--rules", "third-party-cache")
    expect(r.out).toEndWith("\n2 third-party URLs not read; --network reads their cache lifetimes")
  })

  test("img-oversized: a file wider than its declared width at the largest density, without a srcset", async () => {
    const files = {
      "a.html": body(
        [
          '<img src="/x.png" width="100">',
          '<img src="./x.png?v=1" width="319">',
          '<img src="./x.png?px" width="100px">',
          '<img src="/x.png?percent" width="10%">',
          '<img src="/x.png#half" width="320">',
          '<img src="/x.png?set" width="100" srcset="/x.png 640w">',
          '<picture><source srcset="/x.png 640w"><img src="/x.png?picture" width="100"></picture>',
          '<img src="/none.png" width="100">',
          '<img src="/x.png?no-width">',
        ].join(""),
      ),
      "x.png": png(640, 4),
    }
    expect(await found(await built(files), "img-oversized")).toEqual([
      '/a: <img src="/x.png"> is 640 px wide and declared 100 px; 200 px is the most it needs at 2x',
      '/a: <img src="./x.png?v=1"> is 640 px wide and declared 319 px; 638 px is the most it needs at 2x',
      '/a: <img src="./x.png?px"> is 640 px wide and declared 100 px; 200 px is the most it needs at 2x',
    ])
    const dense = { "a.html": body('<img src="/x.png" width="214">'), "x.png": files["x.png"] }
    expect(await found(await built(dense, { densities: [3] }), "img-oversized")).toEqual([])
    expect(await found(await built(dense, { densities: [1] }), "img-oversized")).toHaveLength(1)
  })

  test("img-format: a file that WebP makes at least 1,024 bytes smaller, once, with the pages that name it", async () => {
    const enough = await pngSaving(1024)
    const image = '<img src="/x.png">'
    const root = await built({
      "a.html": body(image),
      "b.html": body(image + '<img src="/less.png"><img src="/still.gif"><img src="/_hamur/image/w_64/x.png">'),
      "c.html": body(image + '<picture><source type="image/webp" srcset="/y.webp"><img src="/y.png"></picture>'),
      "d.html": body(image + '<img src="/broken.png">'),
      "x.png": enough,
      "y.png": enough,
      "_hamur/image/w_64/x.png": enough,
      "less.png": await pngSaving(1023),
      "still.gif": stillGif(),
      "broken.png": enough.slice(0, 200),
    })
    const messages = await found(root, "img-format")
    expect(messages).toHaveLength(1)
    expect(messages[0]).toMatch(
      /^\/x\.png is 1\.\d KiB as PNG and \d+ B as WebP, which saves 1\.0 KiB; used by \/a, \/b, \/c and 1 more$/,
    )
  })

  test("img-format encodes with the quality of the build", async () => {
    const files = { "a.html": body('<img src="/x.png">'), "x.png": await pngSaving(1024, 1) }
    expect(await found(await built(files, { quality: 1 }), "img-format")).toHaveLength(1)
  })

  test("img-lazy-first: the first image that is neither an icon nor in a menu or footer", async () => {
    const lazy = (src: string, sides = "") => `<img src="${src}" ${sides} loading="lazy">`
    const root = await built({
      "a.html": body(
        `<nav>${lazy("/menu.jpg", 'width="640" height="320"')}</nav>${lazy("/logo.svg", 'width="64" height="64"')}${lazy("/icon.png")}${lazy("/hero.jpg", 'width="640" height="320"')}${lazy("/next.jpg")}`,
      ),
      "b.html": body(`<img src="/hero.jpg" width="640" height="320">${lazy("/next.jpg")}`),
      "c.html": body(lazy("/wide.jpg", 'width="101" height="100"')),
      "d.html": body(`<footer>${lazy("/foot.jpg")}</footer>${lazy("/edge.jpg", 'width="100" height="100"')}`),
      "icon.png": png(64, 64),
    })
    expect(await found(root, "img-lazy-first")).toEqual([
      '/a: the first image <img src="/hero.jpg"> is loading="lazy"; the browser fetches it late',
      '/c: the first image <img src="/wide.jpg"> is loading="lazy"; the browser fetches it late',
    ])
  })

  test("public-file-revalidated: a file of public/ of 10,240 bytes and up that no rule keeps", async () => {
    const files = [
      "at.mp4",
      "kept/a.jpg",
      "kept/not/b.jpg",
      "named/c.jpg",
      "poster.jpg",
      "2x.jpg",
      "sp ace.js",
      "kept/off/d.jpg",
    ]
    const root = await built(
      {
        "a.html": page({
          head: '<link rel="preload" as="image" href="/kept/not/b.jpg"><script async src="/sp%20ace.js"></script>',
          body: [
            '<video src="/at.mp4" poster="/poster.jpg"></video>',
            '<picture><source srcset="/small.jpg 1x, /2x.jpg 2x"><img src="/kept/a.jpg"></picture>',
            '<img src="/named/c.jpg"><img src="/kept/off/d.jpg"><img src="/below.jpg"><img src="/_hamur/logo-1a2b.png"><a href="/file.zip">zip</a>',
          ].join(""),
        }),
        ...Object.fromEntries(files.map((name) => [name, new Uint8Array(10_240)])),
        "below.jpg": new Uint8Array(10_239),
        "small.jpg": new Uint8Array(10),
        "_hamur/logo-1a2b.png": new Uint8Array(20_000),
        "file.zip": new Uint8Array(20_000),
      },
      {
        cache: [
          { pattern: "/named/**", value: "public" },
          { pattern: "/kept/**", value: "public, max-age=600" },
          { pattern: "/kept/not/**", value: "no-cache" },
          { pattern: "/kept/off/**", value: false },
        ],
      },
    )
    const line = (file: string) =>
      `${file} (10.0 KiB) is served max-age=0, must-revalidate, so every visit asks the server again; used by /a`
    expect((await found(root, "public-file-revalidated")).sort()).toEqual(
      ["/2x.jpg", "/at.mp4", "/kept/not/b.jpg", "/kept/off/d.jpg", "/named/c.jpg", "/poster.jpg", "/sp ace.js"].map(
        line,
      ),
    )
  })

  test("public-file-revalidated reads a rule's pattern in any case only when the report says caseSensitive false", async () => {
    const files = { "a.html": body('<img src="/kept/a.jpg">'), "kept/a.jpg": new Uint8Array(10_240) }
    const cache = [{ pattern: "/Kept/**", value: "public, max-age=600" }]
    expect(await found(await built(files, { cache }), "public-file-revalidated")).toHaveLength(1)
    expect(await found(await built(files, { cache, caseSensitive: false }), "public-file-revalidated")).toEqual([])
  })

  test("blocking-script: a classic script in the head without async or defer", async () => {
    const root = await built({
      "a.html": page({
        head: [
          '<script src="/legacy.js"></script>',
          '<script src="/typed.js" type="text/javascript"></script>',
          '<script src="/defer.js" defer></script>',
          '<script src="/async.js" async></script>',
          '<script src="/module.js" type="module"></script>',
          '<script src="/old.js" nomodule></script>',
          "<script>inline()</script>",
        ].join(""),
        body: '<script src="/body.js"></script>',
      }),
    })
    expect(await found(root, "blocking-script")).toEqual([
      '/a: <script src="/legacy.js"> in <head> blocks rendering until it has run',
      '/a: <script src="/typed.js"> in <head> blocks rendering until it has run',
    ])
  })

  test("stylesheet-third-party and stylesheet-inlinable: what the head waits for", async () => {
    const sheet = (href: string, more = "") => `<link rel="stylesheet" href="${href}"${more}>`
    const files = {
      "a.html": page({
        head: [
          sheet("https://fonts.test/css2?family=Inter&amp;display=swap"),
          sheet("https://print.test/a.css", ' media="print"'),
          '<link rel="alternate stylesheet" title="Dark" href="https://dark.test/a.css">',
          '<link rel="alternate stylesheet" title="Dark" href="/_hamur/dark-1.css">',
          sheet("https://x.test/_hamur/fits-1.css"),
          sheet("/_hamur/over-1.css"),
          sheet("/_hamur/small-1.css"),
          sheet("/public.css"),
        ].join(""),
        body: sheet("https://late.test/a.css") + "<h1>Hi</h1>",
      }),
      "b.html": page({ head: sheet("//fonts.test/css2?family=Inter&amp;display=swap") }),
      "_hamur/fits-1.css": new Uint8Array(14_600),
      "_hamur/dark-1.css": new Uint8Array(500),
      "_hamur/over-1.css": new Uint8Array(14_601),
      "_hamur/small-1.css": new Uint8Array(100),
      "public.css": new Uint8Array(500),
    }
    expect(
      await found(await built(files, { inlineStyles: 100 }), "stylesheet-third-party,stylesheet-inlinable"),
    ).toEqual([
      "https://fonts.test/css2?family=Inter&display=swap is a third-party stylesheet in <head>: it blocks rendering and opens a connection to fonts.test; used by /a, /b",
      "/_hamur/fits-1.css (14.3 KiB) blocks rendering until it is fetched; build.inlineStyles: 14600 writes it into the page; used by /a",
    ])
  })

  test("first-load-js: a route over audit.firstLoad, with the file of its pattern; nothing without the key", async () => {
    const files = { "index.html": page() }
    const routes = { "/": 150 * 1024, "/blog/:slug": 182.4 * 1024 }
    const root = await built(files, { firstLoad: 150 * 1024 }, routes)
    await mkdir(join(root, ".hamur"), { recursive: true })
    await writeFile(
      join(root, ".hamur/routes.json"),
      JSON.stringify({
        version: 1,
        pages: [{ name: "blog-slug", path: "/blog/:slug", file: "app/pages/blog/[slug].tsx" }],
        server: [],
      }),
    )
    const document = JSON.parse((await hamur("audit", root, "--rules", "first-load-js", "--format", "json")).out)
    expect(document.diagnostics).toMatchObject([
      {
        code: "HAMUR_W0279",
        message: "/blog/:slug: first-load JavaScript is 182.4 KiB gzip, 32.4 KiB over audit.firstLoad (150.0 KiB)",
        file: "app/pages/blog/[slug].tsx",
      },
    ])
    expect(document.result.rules).toEqual(["first-load-js"])
    const without = await hamur("audit", await built(files, {}, routes), "--rules", "first-load-js", "--format", "json")
    expect(JSON.parse(without.out)).toMatchObject({ diagnostics: [], result: { rules: [] } })
  })

  test("a public file is found below app.baseURL, and a file of the build below app.cdnURL without it", async () => {
    for (const cdnURL of ["https://cdn.test/", "https://cdn.test/a/"]) {
      const srcs = ["/docs/x.png", `${cdnURL}_hamur/y-1.png`, "/x.png", `${cdnURL}x.png`]
      const root = await built(
        {
          "a.html": body(srcs.map((src) => `<img src="${src}" width="10">`).join("")),
          "x.png": png(640, 4),
          "_hamur/y-1.png": png(640, 4),
        },
        { baseURL: "/docs/", origins: ["https://cdn.test"], cdnURL },
      )
      expect(await found(root, "img-oversized")).toEqual(
        srcs
          .slice(0, 2)
          .map((src) => `/a: <img src="${src}"> is 640 px wide and declared 10 px; 20 px is the most it needs at 2x`),
      )
    }
  })
})

describe("the rules an audit runs", () => {
  const ran = async (root: string, ...flags: string[]) => {
    const r = await hamur("audit", root, "--format", "json", ...flags)
    expect(r.code, r.err).toBe(0)
    return JSON.parse(r.out).result.rules as string[]
  }
  const offline = PERF_RULES.filter((rule) => !rule.startsWith("third-party-") && rule !== "first-load-js")

  test("--rules takes groups, rules and !, and wins over audit.rules, which wins over every rule", async () => {
    const files = { "index.html": page() }
    const root = await built(files)
    expect(await ran(root)).toEqual([...SEO_RULES, ...offline])
    expect(await ran(root, "--rules", "perf,!img-lazy-first")).toEqual(
      offline.filter((rule) => rule !== "img-lazy-first"),
    )
    expect(await ran(root, "--rules", "!perf")).toEqual([...SEO_RULES])
    expect(await ran(root, "--rules", "h1-count, img-format")).toEqual(["h1-count", "img-format"])
    const configured = await built(files, { rules: ["seo", "!h1-count"] })
    expect(await ran(configured)).toEqual(SEO_RULES.filter((rule) => rule !== "h1-count"))
    expect(await ran(configured, "--rules", "h1-count")).toEqual(["h1-count"])
  })

  test("an unknown name is a usage error before anything is read", async () => {
    for (const [list, name] of [
      ["seo,!nope", "nope"],
      ["", ""],
    ]) {
      const r = await hamur("audit", "missing", `--rules=${list}`)
      expect(r.code).toBe(2)
      expect(r.err).toContain(
        `HAMUR_E0282 --rules "${name}" is not an audit group or rule; use seo, perf or one of: title-missing, `,
      )
    }
  })

  test("the perf group and the default need the build's report, the seo group does not", async () => {
    const root = await site({ "index.html": page({ description: `${LONG} home` }) })
    for (const flags of [[], ["--rules", "perf"], ["--rules", "img-format"]]) {
      const r = await hamur("audit", root, ...flags)
      expect(r.code).toBe(1)
      expect(r.err).toContain("HAMUR_E0284 .output/report.json is missing; run hamur build or hamur generate first")
    }
    expect((await audit(root)).code).toBe(0)
  })

  test("a report without the audit's facts is one of an earlier version, and one that is no JSON says so", async () => {
    const root = await site({ "index.html": page() })
    for (const [text, problem] of [
      ['{"routes":[],"server":[]}', "was written by an earlier version of Hamur"],
      ["{", "is not valid JSON"],
    ]) {
      await writeFile(join(root, ".output/report.json"), text!)
      const r = await hamur("audit", root)
      expect(r.code).toBe(1)
      expect(r.err).toContain(`HAMUR_E0284 .output/report.json ${problem}; run hamur build or hamur generate first`)
    }
  })

  test("findings sort by path, then by rule; --strict exits 1; the config file is never loaded", async () => {
    const root = await built({
      "a.html": page({ title: "A", description: `${LONG} a`, body: '<h1>a</h1><img src="/x.png">' }),
      "b.html": page({ title: "B", description: `${LONG} b`, body: "" }),
    })
    await writeFile(join(root, "hamur.config.ts"), 'throw new Error("loaded")\n')
    const r = await hamur("audit", root)
    expect(r.out).toBe(
      [
        "hamur audit: 2 pages, 3 findings",
        '/a: <img src="/x.png"> has no alt',
        '/a: <img src="/x.png"> has no width and height; the page shifts when it loads',
        "/b has 0 <h1> elements; a page has one",
      ].join("\n"),
    )
    expect(r.code).toBe(0)
    expect((await hamur("audit", root, "--strict")).code).toBe(1)
  })
})

describe("--network", () => {
  let server: Bun.Server<undefined>
  const asked: Array<{ method: string; headers: Headers }> = []
  beforeAll(() => {
    server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch(request) {
        // Copied here: Bun drops a request's unread headers once it is answered.
        asked.push({ method: request.method, headers: new Headers(request.headers) })
        const { pathname } = new URL(request.url)
        if (pathname === "/down.js") return new Response(null, { status: 503 })
        const age = pathname === "/day.css" ? 86_400 : 300
        return new Response(null, { headers: { "cache-control": `public, s-maxage=9, max-age=${age}` } })
      },
    })
  })
  afterAll(() => server.stop(true))

  const pages = () => {
    const { origin } = server.url
    return {
      "a.html": page({
        head: `<script async src="${origin}/five.js#a"></script><link rel="stylesheet" media="print" href="${origin}/day.css"><link rel="preload" as="font" href="${origin}/font.woff2"><link rel="preload" as="fetch" href="${origin}/data.json">`,
      }),
      "b.html": page({ body: `<script defer src="${origin}/five.js"></script><img src="${origin}/down.js">` }),
    }
  }

  test("asks each third-party URL once and reports what is kept for less than a day or not read", async () => {
    const root = await built(pages())
    asked.length = 0
    const r = await hamur("audit", root, "--rules", "perf,!img-size-missing", "--network", "--format", "json")
    const document = JSON.parse(r.out)
    const { origin } = server.url
    expect((document.diagnostics as Array<{ message: string }>).map(({ message }) => message)).toEqual([
      `${origin}/five.js is a third-party script cached for 5m; a visitor downloads it again after that; used by /a, /b`,
      `${origin}/font.woff2 is a third-party font cached for 5m; a visitor downloads it again after that; used by /a`,
      `${origin}/down.js could not be read: HTTP 503; its cache lifetime is unknown; used by /b`,
    ])
    expect(document.result.urls).toBe(4)
    expect(document.result.rules.slice(-2)).toEqual(["third-party-cache", "third-party-unreachable"])
    expect(asked).toHaveLength(4)
    for (const request of asked) {
      expect(request.method).toBe("HEAD")
      expect(request.headers.get("user-agent")).toBe("hamur-audit")
      for (const name of ["cookie", "authorization", "referer"]) expect(request.headers.has(name)).toBe(false)
    }
  })

  test("without the flag nothing is asked and the last line counts the URLs", async () => {
    asked.length = 0
    const root = await built(pages())
    const r = await hamur("audit", root, "--rules", "perf,!img-size-missing")
    expect(r.out).toBe(
      "hamur audit: 2 pages, 0 findings\n4 third-party URLs not read; --network reads their cache lifetimes",
    )
    expect(r.fetched).toBe(0)
    expect(asked).toHaveLength(0)
    const one = await hamur(
      "audit",
      await built({ "a.html": body('<img src="https://y.test/a.png">') }),
      "--rules",
      "third-party-cache",
    )
    expect(one.out).toEndWith("\n1 third-party URL not read; --network reads its cache lifetime")
    expect((await audit(root, "--network")).fetched).toBe(0)
  })
})
