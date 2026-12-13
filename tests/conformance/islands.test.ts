import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile, stat } from "node:fs/promises"
import { dirname, join } from "node:path"
import type { Manifest } from "../../packages/hamur/src/build/context.ts"
import { addBuildLogSink } from "../../packages/hamur/src/log/index.ts"
import { buildFixture, type Fixture } from "../utils/app.ts"

const LIBRARIES = ["preact", "vue", "svelte", "solid", "html"] as const
const PAGE = "HAMUR_ISLAND_PAGE_MARKER_596"
const SLOT = "HAMUR_ISLAND_SLOT_MARKER_603"
const asDocument = { headers: { accept: "text/html" } }

/** The markup the libraries add for their own hydration (comments, Solid's `_hk`) is not what the fixtures compare. */
const plain = (html: string) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/ _hk=[^\s>]+/g, "")

async function filesHolding(dir: string, text: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if ((await readFile(path, "utf8")).includes(text)) found.push(path)
  }
  return found
}

const scriptURLs = (html: string) =>
  [...html.matchAll(/<script type="module" src="([^"]+)"|<link rel="modulepreload" href="([^"]+)"/g)].map(
    (match) => match[1] ?? match[2]!,
  )
const importMap = (html: string) =>
  (
    JSON.parse(/<script type="importmap"[^>]*>([^<]*)<\/script>/.exec(html)?.[1] ?? '{"imports":{}}') as {
      imports: Record<string, string>
    }
  ).imports
const payloadOf = (html: string) =>
  /<script type="application\/json" id="__hamur_payload"[^>]*>([^<]*)<\/script>/.exec(html)?.[1]
/** The island chunk table of an island page's payload: each chunk its islands load and the URL of its file. */
const islandChunks = (html: string) =>
  (JSON.parse(payloadOf(html) ?? "{}") as { islandChunks?: Record<string, string> }).islandChunks ?? {}
/** The URL of the file of island chunk `key`, from the build's manifest. */
const islandChunkURL = async (app: Fixture, key: string) => {
  const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as Manifest
  const url = manifest.islands?.chunks[key]?.js[0]
  expect(url, key).toBeDefined()
  return url!
}

const REACT = /react\.transitional\.element/

/** Every JS file the document's scripts and preloads reach through static imports, as text. */
async function staticGraph(app: Fixture, html: string): Promise<string[]> {
  const map = importMap(html)
  const seen = new Set<string>()
  const queue = scriptURLs(html)
  const codes: string[] = []
  while (queue.length) {
    const url = queue.shift()!
    if (seen.has(url)) continue
    seen.add(url)
    const code = await readFile(join(app.root, ".output/public", url), "utf8")
    codes.push(code)
    for (const [, specifier] of code.matchAll(/(?:^|[;\s}])(?:import|export)\s*(?:[\w*{}\s,$]*from\s*)?"([^"]+)"/g)) {
      const next = map[specifier!] ?? (specifier!.startsWith("/") ? specifier : undefined)
      if (next) queue.push(next)
    }
  }
  return codes
}

/** `entry` and the files it imports statically, by absolute path. */
async function serverGraph(entry: string): Promise<Set<string>> {
  const seen = new Set<string>()
  const queue = [entry]
  while (queue.length) {
    const file = queue.shift()!
    if (seen.has(file)) continue
    seen.add(file)
    const code = await readFile(file, "utf8")
    for (const [, specifier] of code.matchAll(
      /(?:^|[;\s}])(?:import|export)\s*(?:[\w*{}\s,$]*from\s*)?["'](\.[^"']+)["']/g,
    ))
      queue.push(join(dirname(file), specifier!))
  }
  return seen
}

/** The opening tag of island `uid` as the page writes it: chunk, library, directive and serialized props, then `ssr` when the server rendered it. */
const islandTag = (uid: string, name: string, library: string, on: string, ssr: boolean, slotUid?: string) =>
  `<hamur-island uid="${uid}" component="#hamur-chunk/islands/${name}" library="${library}" on="${on.replace(/[()]/g, "\\$&")}" props="[^"]*"${ssr ? ' ssr(?:="")?' : ""}${slotUid ? ` slot-uid="${slotUid}"` : ""}\\s*>`

for (const library of LIBRARIES) {
  describe(`islands · ${library}`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await buildFixture(`islands-${library}`)
    }, 120_000)
    afterAll(() => app?.close())

    async function shippedBytes(html: string): Promise<number> {
      const map = importMap(html)
      const seen = new Set<string>()
      const queue = scriptURLs(html)
      let bytes = 0
      while (queue.length) {
        const url = queue.shift()!
        if (seen.has(url)) continue
        seen.add(url)
        const file = join(app.root, ".output/public", url)
        bytes += (await stat(file)).size
        const code = await readFile(file, "utf8")
        for (const [, specifier] of code.matchAll(
          /(?:^|[;\s}])(?:import|export)\s*(?:[\w*{}\s,$]*from\s*)?"([^"]+)"/g,
        )) {
          const next = map[specifier!] ?? (specifier!.startsWith("/") ? specifier : undefined)
          if (next) queue.push(next)
        }
      }
      return bytes
    }

    test("K110 · an island page ships no app entry, only the islands runtime and its payload", async () => {
      const html = await app.html("/post")
      const entry = /<script type="module" src="([^"]+)"/.exec(await app.html("/full"))![1]!
      expect(html).not.toContain(`src="${entry}"`)
      expect(html).toMatch(/<script type="module" src="[^"]+"/)
      const payload = payloadOf(html)!
      expect(payload).toContain('"islands":true')
      expect(payload).not.toContain('"serverRendered"')
    })

    test("K110 · the island renders inside hamur-island with its chunk, library, directive and props", async () => {
      const html = plain(await app.html("/post"))
      expect(html).toMatch(
        new RegExp(
          `${islandTag("i0", "Counter", library, "visible", true)}[\\s\\S]*?<button[^>]*id="counter"[^>]*>Likes 2</button>[\\s\\S]*?</hamur-island>`,
        ),
      )
      expect(html).toMatch(/props="[^"]*start[^"]*"/)
      expect(html).toContain(`<h1>${PAGE}</h1>`)
    })

    test("K110 · the island page's own code is in the server build only", async () => {
      expect(await filesHolding(join(app.root, ".output/public"), PAGE)).toEqual([])
      expect((await filesHolding(join(app.root, ".output/server"), PAGE)).length).toBeGreaterThan(0)
    })

    test("K110 · an island page without islands carries no module script", async () => {
      const html = await app.html("/still")
      expect(plain(html)).toContain(`<h1>${PAGE} still</h1>`)
      expect(html).not.toContain('type="module"')
      expect(html).not.toContain("__hamur_payload")
    })

    test("K110 · the island page ships less JS than the same component on a fully hydrated page", async () => {
      const islands = await shippedBytes(await app.html("/post"))
      const full = await shippedBytes(await app.html("/full"))
      console.log(`${library} shipped JS: island page ${islands} B, fully hydrated page ${full} B`)
      expect(islands).toBeGreaterThan(0)
      expect(islands).toBeLessThan(full)
    })

    test("K110 · an Island on a full page, outside app/islands/, with a function prop, on never or an unknown directive fails the render", async () => {
      for (const path of ["/wrong-page", "/outside", "/function-prop", "/never", "/unknown-directive"]) {
        expect((await app.fetch(path, asDocument)).status, path).toBe(500)
      }
    })

    test("K110 · an island inside an island is its own root, and both read the route the browser rebuilds", async () => {
      const html = plain(await app.html("/nested"))
      const where = library === "html" ? "nested" : "nested\\|0\\|\\|0"
      expect(html).toMatch(
        new RegExp(
          `${islandTag("i0", "Panel", library, "load", true)}[\\s\\S]*?<p id="where">${where}</p>[\\s\\S]*?${islandTag("i1", "Counter", library, "load", true)}[\\s\\S]*?Inner 5[\\s\\S]*?</hamur-island>[\\s\\S]*?</hamur-island>`,
        ),
      )
      expect(payloadOf(html)).not.toContain("hydrate")
    })

    test("K110 · page text and attributes that hold island markers, the old fixed one or a guessed one, are left as they are", async () => {
      const html = await app.html("/forged")
      expect(html.match(/id="counter"/g)).toHaveLength(1)
      expect(plain(html)).toMatch(
        /<hamur-island uid="i0"[^>]*>[\s\S]*?<button[^>]*id="counter"[^>]*>Forged 3<\/button>[\s\S]*?<\/hamur-island>/,
      )
      expect(plain(html)).toMatch(/<p[^>]*id="forged-text"[^>]*>&lt;!--hamur-island i0--(?:>|&gt;)<\/p>/)
      expect(html).toMatch(/<p[^>]*title="(?:<|&lt;)!--hamur-island i0--(?:>|&gt;)"[^>]*>\s*forged attribute\s*<\/p>/)
      expect(plain(html)).toMatch(/<p[^>]*id="guessed"[^>]*>&lt;!--hamur-island 3f9a1c0b7e2d4a65 i0--(?:>|&gt;)<\/p>/)
    })

    test.skipIf(library !== "html")(
      "K111 · a page's partials render as written, and two with one name still answer the page",
      async () => {
        const html = plain(await app.html("/partial-a"))
        expect(html).toContain('<hamur-partial name="main"><main id="main"><h1>Partial A</h1></main></hamur-partial>')
        expect(html).toContain('<div data-hamur-swap><aside id="sidebar"><a href="/partial-b">To B</a>')
        const twice = await app.fetch("/partial-twice", asDocument)
        expect(twice.status).toBe(200)
        expect(await twice.text()).toContain("<p>two</p>")
      },
    )

    test("K110 · an island that throws while the server renders it shows the nearest route boundary, as a page that throws does", async () => {
      const response = await app.fetch("/fail/island", asDocument)
      const html = plain(await response.text())
      expect(response.status).toBe(500)
      expect(html).toContain("Fail nav")
      expect(html).toContain("Fail boundary 500")
      expect(html).not.toContain("Island page ok")
    })

    test("K110 · each directive's server HTML: the only island holds its fallback and not the component's markup", async () => {
      const html = plain(await app.html("/directives"))
      for (const [uid, name, on, label] of [
        ["i0", "Eager", "load", "eager"],
        ["i1", "Idle", "idle", "idle"],
        ["i2", "Narrow", "media:(max-width: 600px)", "narrow"],
        ["i4", "Below", "visible", "below"],
      ] as const) {
        expect(html).toMatch(
          new RegExp(
            `${islandTag(uid, name, library, on, true)}[\\s\\S]*?<button[^>]*id="${label}"[^>]*>${label} 0</button>`,
          ),
        )
      }
      expect(html).toMatch(
        new RegExp(
          `${islandTag("i3", "Only", library, "only", false)}\\s*<p id="only-fallback">only-fallback</p>\\s*</hamur-island>`,
        ),
      )
      expect(html).not.toContain('id="only"')
      expect(html).not.toContain("only 0")
    })

    test("K110 · the document preloads the load and only islands and the directive modules it uses, never a chunk that waits for its directive", async () => {
      const html = await app.html("/directives")
      const shipped = new Set(scriptURLs(html))
      const url = (key: string) => islandChunkURL(app, key)
      for (const key of [
        "islands/Eager",
        "islands/Only",
        "island-directives/idle",
        "island-directives/media",
        "island-directives/visible",
      ])
        expect(shipped.has(await url(key)), key).toBe(true)
      for (const key of [
        "islands/Idle",
        "islands/Narrow",
        "islands/Below",
        "island-directives/interaction",
        "island-directives/time",
      ])
        expect(shipped.has(await url(key)), key).toBe(false)
    })

    test.skipIf(library === "html")(
      "K112 · two islands render one useState value, which the payload's state carries",
      async () => {
        const html = plain(await app.html("/shared"))
        expect(html).toMatch(
          new RegExp(
            `${islandTag("i0", "Shared", library, "load", true, "si0")}[\\s\\S]*?<button[^>]*id="count-a"[^>]*>count 0</button>`,
          ),
        )
        expect(html).toMatch(
          new RegExp(
            `${islandTag("i1", "Shared", library, "load", true)}[\\s\\S]*?<button[^>]*id="count-b"[^>]*>count 0</button>`,
          ),
        )
        expect(payloadOf(html)).toMatch(/"count"/)
      },
    )

    test.skipIf(library === "html")(
      "K112 · an island's children are rendered by the page inside its hamur-slot, and are in no client file",
      async () => {
        const html = plain(await app.html("/shared"))
        expect(html).toMatch(
          new RegExp(
            `${islandTag("i0", "Shared", library, "load", true, "si0")}[\\s\\S]*?<div id="shared-a">[\\s\\S]*?<hamur-slot uid="si0"\\s*>\\s*<p id="slot">${SLOT} children</p>\\s*${islandTag("i2", "Counter", library, "load", true)}[\\s\\S]*?Slotted 7[\\s\\S]*?</hamur-island>\\s*</hamur-slot>[\\s\\S]*?</div>[\\s\\S]*?</hamur-island>`,
          ),
        )
        expect(html).not.toMatch(
          new RegExp(`${islandTag("i1", "Shared", library, "load", true)}[^<]*<div id="shared-b">[\\s\\S]*?hamur-slot`),
        )
        expect(html.match(/<hamur-slot/g)).toHaveLength(1)
        expect(html.match(new RegExp(SLOT, "g"))).toHaveLength(1)
        expect(payloadOf(html)).not.toContain(SLOT)
        expect(await filesHolding(join(app.root, ".output/public"), SLOT)).toEqual([])
        expect((await filesHolding(join(app.root, ".output/server"), SLOT)).length).toBeGreaterThan(0)
      },
    )
  })
}

describe("islands · html with react and svelte islands", () => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture("islands-html-mixed")
  }, 120_000)
  afterAll(() => app?.close())

  test("K113 · each island is rendered by its own library's adapter and marked with it", async () => {
    const html = plain(await app.html("/"))
    expect(html).toMatch(
      new RegExp(
        `${islandTag("i0", "react/ReactCounter", "react", "load", true)}[\\s\\S]*?<button[^>]*id="react-counter"[^>]*>React 2</button>[\\s\\S]*?</hamur-island>`,
      ),
    )
    expect(html).toMatch(
      new RegExp(
        `${islandTag("i1", "svelte/SvelteCounter", "svelte", "load", true)}[\\s\\S]*?<button[^>]*id="svelte-counter"[^>]*>Svelte 3</button>[\\s\\S]*?</hamur-island>`,
      ),
    )
    expect(html).toMatch(
      new RegExp(
        `${islandTag("i2", "HtmlCounter", "html", "load", true)}[\\s\\S]*?<button[^>]*id="html-counter"[^>]*>Html 4</button>[\\s\\S]*?</hamur-island>`,
      ),
    )
  })

  test("K113 · the page is a string function: it ships no app entry, only the islands runtime and its payload", async () => {
    const html = await app.html("/")
    expect(payloadOf(html)).toContain('"islands":true')
    expect(
      Object.keys(islandChunks(html))
        .filter((name) => name.startsWith("#hamur-chunk/islands/"))
        .sort(),
    ).toEqual([
      "#hamur-chunk/islands/HtmlCounter",
      "#hamur-chunk/islands/react/ReactCounter",
      "#hamur-chunk/islands/svelte/SvelteCounter",
    ])
  })

  test("K114 · a page with only the svelte island loads no React chunk, and the page with the react island preloads it", async () => {
    const lazy = await app.html("/svelte")
    const lazyFiles = await staticGraph(app, lazy)
    expect(lazyFiles.some((code) => REACT.test(code))).toBe(false)
    expect(scriptURLs(lazy)).not.toContain(await islandChunkURL(app, "island-libraries/react"))
    expect(Object.keys(islandChunks(lazy))).toContain("#hamur-chunk/island-libraries/svelte")
    expect(lazy).toContain('library="svelte"')

    const both = await app.html("/")
    expect(scriptURLs(both)).toContain(await islandChunkURL(app, "island-libraries/react"))
    expect(scriptURLs(both)).toContain(await islandChunkURL(app, "island-libraries/svelte"))
    expect((await staticGraph(app, both)).some((code) => REACT.test(code))).toBe(true)
  })

  test("K114 · each library's island entry, the app's own included, is a chunk of its own named by the page's island chunk table", async () => {
    const table = islandChunks(await app.html("/"))
    expect(
      Object.keys(table)
        .filter((name) => name.startsWith("#hamur-chunk/island-libraries/"))
        .sort(),
    ).toEqual([
      "#hamur-chunk/island-libraries/html",
      "#hamur-chunk/island-libraries/react",
      "#hamur-chunk/island-libraries/svelte",
    ])
  })

  test("K114 · .output/server loads the react server runtime only through the react island's module", async () => {
    const server = join(app.root, ".output/server")
    const entry = join(server, "index.mjs")
    const reached = await serverGraph(entry)
    for (const file of reached) expect(await readFile(file, "utf8")).not.toMatch(REACT)
    const holding = await filesHolding(server, "react.transitional.element")
    expect(holding.length).toBeGreaterThan(0)
    expect(holding.some((file) => reached.has(file))).toBe(false)
  })

  test("K113 · the old experimental.islands.libraries fails at load and names the new key", async () => {
    await expect(
      buildFixture("islands-html-mixed", {
        config: { experimental: { islands: { libraries: ["react", "svelte"] } } } as never,
      }),
    ).rejects.toThrow("experimental.islands.libraries moved to experimental.islandLibraries")
  })
})

describe("islands · html with preact and svelte islands", () => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture("islands-html-preact")
  }, 120_000)
  afterAll(() => app?.close())

  test("K114 · a preact .tsx island renders with preact's JSX, not React's", async () => {
    const html = plain(await app.html("/"))
    expect(html).toMatch(
      new RegExp(
        `${islandTag("i0", "preact/PreactCounter", "preact", "load", true)}[\\s\\S]*?<button[^>]*id="preact-counter"[^>]*>Preact 2</button>[\\s\\S]*?</hamur-island>`,
      ),
    )
    expect(html).toMatch(
      new RegExp(
        `${islandTag("i1", "svelte/SvelteCounter", "svelte", "load", true)}[\\s\\S]*?<button[^>]*id="svelte-counter"[^>]*>Svelte 3</button>[\\s\\S]*?</hamur-island>`,
      ),
    )
    expect(await filesHolding(join(app.root, ".output"), "react.transitional.element")).toEqual([])
  })

  test("K114 · a page with the preact island alone loads no svelte chunk, and the page with both loads each", async () => {
    const only = await app.html("/preact")
    expect(scriptURLs(only)).toContain(await islandChunkURL(app, "island-libraries/preact"))
    expect(scriptURLs(only)).not.toContain(await islandChunkURL(app, "island-libraries/svelte"))
    expect(only).toContain('library="preact"')
    const both = await app.html("/")
    expect(scriptURLs(both)).toContain(await islandChunkURL(app, "island-libraries/preact"))
    expect(scriptURLs(both)).toContain(await islandChunkURL(app, "island-libraries/svelte"))
  })
})

describe("islands · build log", () => {
  test("a build with islands does not warn about an import() with a computed specifier", async () => {
    const lines: string[] = []
    const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
    let app: Fixture | undefined
    try {
      app = await buildFixture("islands-html")
    } finally {
      remove()
      await app?.close()
    }
    expect(lines.filter((line) => line.includes("HAMUR_W1218"))).toEqual([])
  }, 120_000)
})
