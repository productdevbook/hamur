import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { addBuildLogSink, type LogRecord } from "../../../packages/hamur/src/log/index.ts"
import { setRoutePaths } from "../../../packages/hamur/src/app/route-paths.ts"
import { breadcrumbItems, routeOf } from "../../../packages/seo/src/runtime/breadcrumbs.ts"
import { setSchemaStore, type SchemaStore } from "../../../packages/seo/src/runtime/schema-store.ts"
import { buildFixture, type Fixture, type FixtureOptions } from "../../utils/app.ts"
import { devFixture } from "../../utils/vite-compat.ts"
import seo from "../../../packages/seo/src/index.ts"

const html = { accept: "text/html" }

async function build(
  options: FixtureOptions = {},
  env: Record<string, string> = {},
): Promise<{ fixture: Fixture; logs: string[] }> {
  const logs: string[] = []
  const remove = addBuildLogSink({
    write: (record: LogRecord) => void logs.push(`[${record.bindings.name}] ${record.msg}`),
  })
  const before = Object.fromEntries(Object.keys(env).map((name) => [name, process.env[name]]))
  Object.assign(process.env, env)
  try {
    return { fixture: await buildFixture("seo-basic", options), logs }
  } finally {
    remove()
    for (const [name, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

describe("production", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = (await build()).fixture
  })
  afterAll(() => fixture.close())

  test("/robots.txt answers text/plain with the groups, the rule lines and the AI crawlers", async () => {
    const response = await fixture.fetch("/robots.txt")
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8")
    const text = await response.text()
    expect(
      text.startsWith("User-agent: *\nDisallow: /drafts/\nDisallow: /admin/\n\nUser-agent: GPTBot\nDisallow: /\n"),
    ).toBe(true)
    for (const bot of ["ClaudeBot", "CCBot", "Google-Extended"])
      expect(text).toContain(`User-agent: ${bot}\nDisallow: /\n`)
  })

  test("a page has no X-Robots-Tag and no robots meta", async () => {
    const response = await fixture.fetch("/", { headers: html })
    expect(response.headers.get("x-robots-tag")).toBeNull()
    expect(await response.text()).not.toContain('name="robots"')
  })
})

describe("the web app manifest", () => {
  test("/manifest.webmanifest answers application/manifest+json with the site's name, and / links it", async () => {
    const fixture = (await build()).fixture
    try {
      const response = await fixture.fetch("/manifest.webmanifest")
      expect(response.status).toBe(200)
      expect(response.headers.get("content-type")).toBe("application/manifest+json; charset=utf-8")
      expect(await response.json()).toEqual({
        start_url: "/",
        name: "Example",
        short_name: "Ex",
        display: "standalone",
      })
      expect(await (await fixture.fetch("/", { headers: html })).text()).toContain(
        '<link rel="manifest" href="/manifest.webmanifest" data-hamur-head>',
      )
    } finally {
      await fixture.close()
    }
  })

  test("HAMUR_SITE_NAME sets the name", async () => {
    const fixture = (await build({}, { HAMUR_SITE_NAME: "From Env" })).fixture
    try {
      expect(((await (await fixture.fetch("/manifest.webmanifest")).json()) as { name: string }).name).toBe("From Env")
    } finally {
      await fixture.close()
    }
  })

  test("app.manifest: false has no route and no link", async () => {
    const fixture = (await build({ config: { app: { manifest: false } } as never })).fixture
    try {
      expect((await fixture.fetch("/manifest.webmanifest")).status).toBe(404)
      expect(await (await fixture.fetch("/", { headers: html })).text()).not.toContain('rel="manifest"')
    } finally {
      await fixture.close()
    }
  })
})

const pngBytes = (size: number) =>
  Buffer.from([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    0,
    0,
    0,
    13,
    0x49,
    0x48,
    0x44,
    0x52,
    0,
    0,
    0,
    size,
    0,
    0,
    0,
    size,
    8,
    6,
    0,
    0,
    0,
  ])
const icoBytes = Buffer.from([
  0,
  0,
  1,
  0,
  2,
  0,
  ...[16, 32].flatMap((size) => [size, size, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
])

describe("icon files", () => {
  const prepare = async (root: string) => {
    await mkdir(join(root, "app"), { recursive: true })
    await writeFile(join(root, "app/favicon.ico"), icoBytes)
    await writeFile(join(root, "app/icon.png"), pngBytes(32))
    await writeFile(join(root, "app/apple-icon.png"), pngBytes(180))
  }

  test("/ links every icon and each URL answers its file", async () => {
    const fixture = (await build({ prepare })).fixture
    try {
      const page = await (await fixture.fetch("/", { headers: html })).text()
      const icon = /<link rel="icon" href="(\/_hamur\/icon-[0-9a-f]{8}\.png)" type="image\/png" sizes="32x32"/.exec(
        page,
      )
      const apple = /<link rel="apple-touch-icon" href="(\/_hamur\/apple-icon-[0-9a-f]{8}\.png)" sizes="180x180"/.exec(
        page,
      )
      expect(icon).not.toBeNull()
      expect(apple).not.toBeNull()
      expect(page).toContain('<link rel="icon" href="/favicon.ico" sizes="16x16 32x32"')
      expect(page.indexOf("/favicon.ico")).toBeLessThan(page.indexOf(icon![1]!))
      expect(page.indexOf(icon![1]!)).toBeLessThan(page.indexOf(apple![1]!))
      for (const [path, type] of [
        ["/favicon.ico", "image/x-icon"],
        [icon![1]!, "image/png"],
        [apple![1]!, "image/png"],
      ] as const) {
        const response = await fixture.fetch(path)
        expect(response.status).toBe(200)
        expect(response.headers.get("content-type")).toBe(type)
      }
      expect(Buffer.from(await (await fixture.fetch("/favicon.ico")).arrayBuffer())).toEqual(icoBytes)
    } finally {
      await fixture.close()
    }
  })

  test("public/favicon.ico together with app/favicon.ico fails the build", async () => {
    const prepareBoth = async (root: string) => {
      await prepare(root)
      await mkdir(join(root, "public"), { recursive: true })
      await writeFile(join(root, "public/favicon.ico"), icoBytes)
    }
    await expect(build({ prepare: prepareBoth })).rejects.toThrow(
      "HAMUR_E1379 public/favicon.ico and app/favicon.ico both exist; keep one",
    )
  })
})

const pngSized = (width: number, height: number) =>
  Buffer.from([
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    0,
    0,
    0,
    13,
    0x49,
    0x48,
    0x44,
    0x52,
    0,
    0,
    width >> 8,
    width & 255,
    0,
    0,
    height >> 8,
    height & 255,
    8,
    6,
    0,
    0,
    0,
  ])

describe("Open Graph and Twitter image files", () => {
  const prepare = async (root: string) => {
    await mkdir(join(root, "app/pages/blog"), { recursive: true })
    await mkdir(join(root, "app/pages/admin"), { recursive: true })
    await writeFile(join(root, "app/opengraph-image.png"), pngSized(1200, 630))
    await writeFile(join(root, "app/opengraph-image.alt.txt"), "Example\n")
    await writeFile(join(root, "app/pages/blog/opengraph-image.png"), pngSized(600, 315))
    await writeFile(join(root, "app/pages/blog/opengraph-image.alt.txt"), "A blog post")
    await writeFile(join(root, "app/pages/blog/twitter-image.png"), pngSized(800, 418))
    await writeFile(join(root, "app/pages/blog/twitter-image.alt.txt"), "Blog card")
    await writeFile(join(root, "app/pages/admin/opengraph-image.png"), pngSized(300, 200))
  }
  const tag = (property: string, content: string) =>
    `<meta property="${property}" content="${content}" data-hamur-head>`

  test("/blog/my-post has the absolute og:image with type, width, height and alt, and the URL answers the file", async () => {
    const fixture = (await build({ prepare })).fixture
    try {
      const page = await (await fixture.fetch("/blog/my-post", { headers: html })).text()
      const found =
        /<meta property="og:image" content="https:\/\/example\.com(\/_hamur\/opengraph-image-[0-9a-f]{8}\.png)" data-hamur-head>/.exec(
          page,
        )
      expect(found).not.toBeNull()
      const order = ["og:image", "og:image:type", "og:image:width", "og:image:height", "og:image:alt"].map((name) =>
        page.indexOf(`property="${name}"`),
      )
      expect(order).toEqual([...order].sort((a, b) => a - b))
      expect(order.every((index) => index !== -1)).toBe(true)
      expect(page).toContain(tag("og:image:type", "image/png"))
      expect(page).toContain(tag("og:image:width", "600"))
      expect(page).toContain(tag("og:image:height", "315"))
      expect(page).toContain(tag("og:image:alt", "A blog post"))
      expect(page).toMatch(
        /<meta name="twitter:image" content="https:\/\/example\.com\/_hamur\/twitter-image-[0-9a-f]{8}\.png" data-hamur-head>/,
      )
      expect(page).toContain('<meta name="twitter:image:alt" content="Blog card" data-hamur-head>')
      const response = await fixture.fetch(found![1]!)
      expect(response.status).toBe(200)
      expect(response.headers.get("content-type")).toBe("image/png")
      expect(Buffer.from(await response.arrayBuffer())).toEqual(pngSized(600, 315))
    } finally {
      await fixture.close()
    }
  })

  test("/ and /about take the image of app/, /admin the nearer one of its folder", async () => {
    const fixture = (await build({ prepare })).fixture
    try {
      for (const path of ["/", "/about"]) {
        const page = await (await fixture.fetch(path, { headers: html })).text()
        expect(page, path).toContain(tag("og:image:width", "1200"))
        expect(page, path).toContain(tag("og:image:alt", "Example"))
        expect(page, path).not.toContain("twitter:image")
      }
      const admin = await (await fixture.fetch("/admin", { headers: html })).text()
      expect(admin).toContain(tag("og:image:width", "300"))
      expect(admin).not.toContain("og:image:alt")
    } finally {
      await fixture.close()
    }
  })

  test("a page's own useSeoMeta ogImage replaces the whole group of the file", async () => {
    const fixture = (await build({ prepare })).fixture
    try {
      const page = await (await fixture.fetch("/og", { headers: html })).text()
      expect(page).toContain(tag("og:image", "https://example.com/og.png"))
      expect(page).not.toContain("og:image:width")
      expect(page).not.toContain("og:image:alt")
      expect(page).not.toContain("opengraph-image-")
    } finally {
      await fixture.close()
    }
  })

  test("a page file named opengraph-image fails the build", async () => {
    const prepareReserved = async (root: string) => {
      await mkdir(join(root, "app/pages/blog"), { recursive: true })
      await writeFile(join(root, "app/pages/blog/opengraph-image.ts"), "export default () => 'x';\n")
    }
    await expect(build({ prepare: prepareReserved })).rejects.toThrow(
      'app/pages/blog/opengraph-image.ts: HAMUR_E1001 "opengraph-image" is the name of a metadata file; an Open Graph image is a .png, .jpg, .jpeg or .gif file',
    )
  })

  test("a file whose header is not a PNG fails the build with its path", async () => {
    const prepareBroken = async (root: string) => {
      await mkdir(join(root, "app"), { recursive: true })
      await writeFile(join(root, "app/opengraph-image.png"), Buffer.alloc(40))
    }
    await expect(build({ prepare: prepareBroken })).rejects.toThrow(
      "app/opengraph-image.png: HAMUR_E1455 not a PNG file (no IHDR chunk)",
    )
  })
})

describe("site defaults in the head", () => {
  test("/blog/my-post?utm=x has the canonical without the query, og:site_name and the site template", async () => {
    const fixture = (await build()).fixture
    try {
      const text = await (await fixture.fetch("/blog/my-post?utm=x", { headers: html })).text()
      expect(text).toContain('<link rel="canonical" href="https://example.com/blog/my-post" data-hamur-head>')
      expect(text).toContain('<meta property="og:url" content="https://example.com/blog/my-post" data-hamur-head>')
      expect(text).toContain('<meta property="og:site_name" content="Example" data-hamur-head>')
      expect(text).toContain("<title>My Post | Example</title>")
    } finally {
      await fixture.close()
    }
  })

  test('useSeoMeta({ ogImage: "/og.png" }) renders an absolute URL and the twitter card', async () => {
    const fixture = (await build()).fixture
    try {
      const text = await (await fixture.fetch("/og", { headers: html })).text()
      expect(text).toContain('content="https://example.com/og.png"')
      expect(text).toContain('<meta name="twitter:card" content="summary_large_image" data-hamur-head>')
    } finally {
      await fixture.close()
    }
  })
})

describe("HAMUR_SITE_ENV=staging", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = (await build({}, { HAMUR_SITE_ENV: "staging" })).fixture
  })
  afterAll(() => fixture.close())

  test("every HTML answer carries the header and the meta, and /robots.txt disallows everything", async () => {
    for (const path of ["/", "/missing"]) {
      const response = await fixture.fetch(path, { headers: html })
      expect(response.headers.get("x-robots-tag"), path).toBe("noindex, nofollow")
      expect(await response.text(), path).toContain('<meta name="robots" content="noindex, nofollow">')
    }
    const robots = await fixture.fetch("/robots.txt")
    expect(robots.headers.get("x-robots-tag")).toBeNull()
    expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n")
  })
})

describe("the app's own robots.txt", () => {
  test("a public/robots.txt is served as written and the module logs it", async () => {
    const { fixture, logs } = await build({
      prepare: async (root) => {
        await mkdir(join(root, "public"), { recursive: true })
        await writeFile(join(root, "public/robots.txt"), "User-agent: *\nDisallow: /own/\n")
      },
    })
    try {
      expect(await (await fixture.fetch("/robots.txt")).text()).toBe("User-agent: *\nDisallow: /own/\n")
      expect(
        logs.filter((line) => line === "[seo] public/robots.txt exists; @hamur/seo serves no /robots.txt"),
      ).toHaveLength(1)
    } finally {
      await fixture.close()
    }
  })

  test("a handler whose route is /robots.txt answers it and the module logs it, with no build error", async () => {
    const { fixture, logs } = await build({
      prepare: async (root) => {
        await mkdir(join(root, "server"), { recursive: true })
        await writeFile(join(root, "server/index.ts"), 'export { ownRobots } from "./robots.ts";\n')
        await writeFile(
          join(root, "server/robots.ts"),
          'import { defineHandler } from "hamur/server";\nexport const ownRobots = defineHandler({ route: "/robots.txt", method: "GET", raw: true, handler: () => new Response("own handler") });\n',
        )
      },
    })
    try {
      expect(await (await fixture.fetch("/robots.txt")).text()).toBe("own handler")
      expect(logs).toContain("[seo] server/robots.ts#ownRobots answers /robots.txt; @hamur/seo serves none")
    } finally {
      await fixture.close()
    }
  })
})

describe("seo.robots: false", () => {
  test("serves no /robots.txt", async () => {
    const { fixture } = await build({ config: { use: [seo({ robots: false })] } })
    try {
      expect((await fixture.fetch("/robots.txt")).status).toBe(404)
    } finally {
      await fixture.close()
    }
  })
})

describe("the static preset", () => {
  test("writes .output/public/robots.txt", async () => {
    const { fixture } = await build({ preset: "static" })
    try {
      expect(await readFile(join(fixture.root, ".output/public/robots.txt"), "utf8")).toContain(
        "User-agent: *\nDisallow: /drafts/\nDisallow: /admin/\n",
      )
    } finally {
      await fixture.close()
    }
  })
})

describe("hamur dev", () => {
  test("useBreadcrumbItems renders the same links on the server as the browser computes from the route list", async () => {
    const dev = await devFixture("seo-basic", "Local:", async (root) => {
      await mkdir(join(root, "app/pages/zz"), { recursive: true })
      await writeFile(
        join(root, "app/pages/zz/crumbs.ts"),
        [
          `import { useBreadcrumbItems } from "@hamur/seo/html"`,
          `export default function Crumbs(): string {`,
          `  return '<pre id="crumbs">' + JSON.stringify(useBreadcrumbItems().map((item) => item.to ?? null)) + "</pre>"`,
          `}`,
          "",
        ].join("\n"),
      )
    })
    try {
      const page = await dev.until(
        async () => (await fetch(`${dev.base}/zz/crumbs`, { headers: html })).text(),
        (text) => text.includes('id="crumbs"'),
        "the crumbs page",
      )
      const served = JSON.parse(page.match(/<pre id="crumbs">(.*?)<\/pre>/)![1]!)

      const app = {} as never
      setSchemaStore(app, { titles: {}, base: "" } as unknown as SchemaStore)
      setRoutePaths([
        { name: "index", path: "/" },
        { name: "zz-crumbs", path: "/zz/crumbs" },
      ])
      const browser = breadcrumbItems({ path: "/zz/crumbs", resolve: (to) => routeOf(app, to), titles: {} }).map(
        (item) => item.to ?? null,
      )

      expect(browser).toEqual(["/", null, "/zz/crumbs"])
      expect(served).toEqual(browser)
    } finally {
      await dev.stop()
    }
  }, 120_000)
})
