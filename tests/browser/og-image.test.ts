import { afterAll, beforeAll, expect, test } from "bun:test"
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../utils/app.ts"
import { STATIC_CONFIG } from "../utils/pages.ts"
import { browserDescribe, SERVER_TIMEOUT } from "./runner.ts"
import ogImage from "../../packages/og-image/src/index.ts"

const CARD = `import { defineOgTemplate, html } from "@hamur/og-image/template";

export default defineOgTemplate((props: { title: string }) => html\`<div style="width:100%;height:100%;background:#0b1020;color:#fff"><h1>\${props.title}</h1><img src="https://example.com/tracker.png"><img src="/logo.svg"></div>\`);
`

const PAGE = (title: string, alt: string) => `import { defineOgImage } from "@hamur/og-image/html";

export default function Page(): string {
  defineOgImage({ template: "Card", props: { title: "${title}" }, alt: "${alt}" });
  return "<main><h1>OG</h1></main>";
}
`

/** The image URL of a page, as its `og:image` tag holds it. */
async function imageOf(app: Fixture, path: string): Promise<string> {
  const match = /<meta property="og:image" content="https:\/\/example\.com(\/_hamur\/og\/[0-9a-f]{16}\.png)"/.exec(
    await app.html(path),
  )
  expect(match).not.toBeNull()
  return match![1]!
}

for (const preset of ["static", "bun"] as const)
  browserDescribe(`OG images rasterised by Bun.WebView at build, on ${preset}`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await buildFixture("conformance-html", {
        preset,
        config: {
          ...(preset === "static" ? STATIC_CONFIG : { prerender: { failOnError: false } }),
          use: [ogImage()],
          site: { url: "https://example.com" },
          routeRules: Object.fromEntries(["a", "b", "c", "d"].map((name) => [`/og/${name}`, { prerender: true }])),
        },
        prepare: async (root) => {
          await mkdir(join(root, "app/og"), { recursive: true })
          await mkdir(join(root, "app/pages/og"), { recursive: true })
          await mkdir(join(root, "public"), { recursive: true })
          await writeFile(join(root, "app/og/Card.ts"), CARD)
          for (const name of ["a", "b", "c"])
            await writeFile(join(root, `app/pages/og/${name}.ts`), PAGE("Hello OG", `Card ${name}`))
          await writeFile(join(root, "app/pages/og/d.ts"), PAGE("Another", "Card d"))
          await writeFile(
            join(root, "public/logo.svg"),
            '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
          )
        },
      })
    }, SERVER_TIMEOUT)

    afterAll(() => app?.close())

    test("pages with equal props share one file, a page with its own props has another, each a 1200 × 630 PNG", async () => {
      const [a, b, c, d] = await Promise.all(["a", "b", "c", "d"].map((name) => imageOf(app, `/og/${name}`)))
      expect([b, c]).toEqual([a, a])
      expect(d).not.toBe(a)
      const files = await readdir(join(app.root, ".output/public/_hamur/og"))
      expect(files.sort()).toEqual([a!, d!].map((url) => url.slice("/_hamur/og/".length)).sort())
      for (const url of [a!, d!]) {
        const answer = await app.fetch(url)
        expect([answer.status, answer.headers.get("content-type"), answer.headers.get("cache-control")]).toEqual([
          200,
          "image/png",
          "public, max-age=31536000, immutable",
        ])
        const meta = await new Bun.Image(new Uint8Array(await answer.arrayBuffer())).metadata()
        expect(meta).toEqual({ width: 1200, height: 630, format: "png" })
      }
    })

    test("the alt text stays the page's own, and the payload holds the tags' URL", async () => {
      const html = await app.html("/og/b")
      expect(html).toContain('<meta property="og:image:alt" content="Card b"')
      expect(html).toContain('"hamur:og-image"')
      // og:image, twitter:image and the payload's state
      expect(html.split(await imageOf(app, "/og/b")).length - 1).toBeGreaterThan(2)
    })
  })

const body = (extra: string) =>
  `<div style="width:100%;height:100%;background:#fff;color:#111;font:400 96px Inter, sans-serif">${extra}Hamburgefonstiv 0123</div>`

const OFFLINE = `import { defineOgTemplate, html } from "@hamur/og-image/template";

export default defineOgTemplate(() => html\`${body("")}\`);
`

const ONLINE = `import { defineOgTemplate, html } from "@hamur/og-image/template";

export default defineOgTemplate(() => html\`<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400">${body("")}\`);
`

const FONT_PAGE = (template: string) => `import { defineOgImage } from "@hamur/og-image/html";

export default function Page(): string {
  defineOgImage({ template: "${template}" });
  return "<main><h1>OG</h1></main>";
}
`

browserDescribe("fonts inlined into the template, no network", () => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture("conformance-html", {
      preset: "static",
      config: {
        ...STATIC_CONFIG,
        use: [ogImage({ fonts: ["Inter:400"], emoji: false })],
        site: { url: "https://example.com" },
      },
      prepare: async (root) => {
        await mkdir(join(root, "app/og"), { recursive: true })
        await mkdir(join(root, "app/pages/og"), { recursive: true })
        await mkdir(join(root, "public/fonts"), { recursive: true })
        await copyFile(
          join(import.meta.dir, "../fixtures/fonts-local/public/Inter.woff2"),
          join(root, "public/fonts/Inter-400.woff2"),
        )
        await writeFile(join(root, "app/og/Offline.ts"), OFFLINE)
        await writeFile(join(root, "app/og/Online.ts"), ONLINE)
        await writeFile(join(root, "app/pages/og/offline.ts"), FONT_PAGE("Offline"))
        await writeFile(join(root, "app/pages/og/online.ts"), FONT_PAGE("Online"))
      },
    })
  }, SERVER_TIMEOUT)

  afterAll(() => app?.close())

  test("a template that asks the network for Inter gives the PNG of one that does not, since the build inlines the font and blocks the network", async () => {
    const online = await imageOf(app, "/og/online")
    const offline = await imageOf(app, "/og/offline")
    expect(online).not.toBe(offline)
    const hash = async (url: string) =>
      new Bun.CryptoHasher("sha256").update(await Bun.file(join(app.root, ".output/public", url)).bytes()).digest("hex")
    expect(await hash(online)).toBe(await hash(offline))
  })
})
