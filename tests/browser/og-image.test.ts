import { afterAll, beforeAll, expect, test } from "bun:test"
import { copyFile, mkdir, readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../utils/app.ts"
import { browserDescribe, SERVER_TIMEOUT } from "./runner.ts"
import ogImage from "../../packages/og-image/src/index.ts"

const CARD = `import { defineOgTemplate, html } from "@hamur/og-image/template";

export default defineOgTemplate((props: { title: string }) => html\`<div style="width:100%;height:100%;background:#0b1020;color:#fff"><h1>\${props.title}</h1><img src="https://example.com/tracker.png"><img src="/logo.svg"></div>\`);
`

const PAGE = `import { defineOgImage } from "@hamur/og-image/html";

export default function Page(): string {
  defineOgImage({ template: "Card", props: { title: "Hello OG" } });
  return "<main><h1>OG</h1></main>";
}
`

browserDescribe("OG images rasterised by Bun.WebView at build", () => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture("conformance-html", {
      preset: "static",
      config: { modules: [ogImage], site: { url: "https://example.com" }, prerender: { failOnError: false } },
      prepare: async (root) => {
        await mkdir(join(root, "app/og"), { recursive: true })
        await mkdir(join(root, "app/pages/og"), { recursive: true })
        await mkdir(join(root, "public"), { recursive: true })
        await writeFile(join(root, "app/og/Card.ts"), CARD)
        await writeFile(join(root, "app/pages/og/a.ts"), PAGE)
        await writeFile(
          join(root, "public/logo.svg"),
          '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
        )
      },
    })
  }, SERVER_TIMEOUT)

  afterAll(() => app?.close())

  test("hamur generate writes .output/public/_hamur/og/<page>.<v>.png, a 1200 × 630 PNG, for the page's og:image", async () => {
    const dir = join(app.root, ".output/public/_hamur/og/og")
    const files = await readdir(dir)
    expect(files).toEqual([expect.stringMatching(/^a\.[0-9a-f]{8}\.png$/)])
    expect(await app.html("/og/a")).toContain(
      `<meta property="og:image" content="https://example.com/_hamur/og/og/${files[0]}"`,
    )
    const meta = await new Bun.Image(await Bun.file(join(dir, files[0]!)).bytes()).metadata()
    expect(meta).toEqual({ width: 1200, height: 630, format: "png" })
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
        modules: [ogImage],
        site: { url: "https://example.com" },
        ogImage: { fonts: ["Inter:400"], emoji: false },
        prerender: { failOnError: false },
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
    const dir = join(app.root, ".output/public/_hamur/og/og")
    const files = await readdir(dir)
    const hash = async (page: string) => {
      const file = files.find((name) => name.startsWith(`${page}.`))
      expect(file).toBeDefined()
      return new Bun.CryptoHasher("sha256").update(await Bun.file(join(dir, file!)).bytes()).digest("hex")
    }
    expect(await hash("online")).toBe(await hash("offline"))
  })
})
