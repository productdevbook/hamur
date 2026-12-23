import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { templateVersion } from "../packages/og-image/src/build/templates.ts"
import { resolveOptions } from "../packages/og-image/src/options.ts"
import { signature } from "../packages/og-image/src/server/sign.ts"
import { encodeParams, imageFile, imageVersion, signedText } from "../packages/og-image/src/url.ts"
import { buildFixture, type Fixture } from "./utils/app.ts"
import ogImage from "../packages/og-image/src/index.ts"

const SECRET = (process.env.HAMUR_OG_SECRET ??= "og-image-fixture-secret-0123456789abcdef")
const TIMEOUT = 120_000

const POST = `import { defineOgTemplate, escapeHtml } from "@hamur/og-image/template";

export default defineOgTemplate((props: { title: string }) => \`<h1 style="font:700 72px sans-serif">\${escapeHtml(props.title)}</h1>\`);
`

const page = (call: string) => `import { defineOgImage } from "@hamur/og-image/html";

export default function Page(): string {
  ${call}
  return "<main><h1>Post</h1></main>";
}
`

async function filesBelow(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  return entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name))
}

test(
  "an app with the module builds on cloudflare, whose server has no build tooling",
  async () => {
    const app = await buildFixture("conformance-html", {
      preset: "cloudflare",
      config: { use: [ogImage()], site: { url: "https://example.com" } },
    })
    await app.close()
  },
  TIMEOUT,
)

describe("@hamur/og-image on the bun preset with ogImage.runtime and no run-time browser", () => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture("conformance-html", {
      preset: "bun",
      config: { use: [ogImage({ runtime: {} })], site: { url: "https://example.com" } },
      prepare: async (root) => {
        await mkdir(join(root, "app/og"), { recursive: true })
        await mkdir(join(root, "app/pages/og"), { recursive: true })
        await writeFile(join(root, "app/og/Post.ts"), POST)
        await writeFile(
          join(root, "app/pages/og/a.ts"),
          page(`defineOgImage({ template: "Post", props: { title: "A <b>" } });`),
        )
      },
    })
  }, TIMEOUT)

  afterAll(() => app?.close())

  const signed = async (page: string, ext: "svg" | "html" = "svg"): Promise<URL> => {
    const props = { title: "A" }
    const v = imageVersion({
      page,
      template: "Post",
      version: templateVersion(new TextEncoder().encode(POST), resolveOptions(undefined)),
      props,
      width: 1200,
      height: 630,
    })
    const p = encodeParams(["Post", props, 1200, 630])
    const s = await signature(signedText(page, v, ext, p), SECRET)
    return new URL(`https://example.com/_hamur/og/${imageFile(page, v, ext)}?p=${p}&s=${s}`)
  }

  test("a page rendered at run time gets the signed SVG URL, which answers the template in a foreignObject, immutable", async () => {
    const html = await app.html("/og/a")
    expect(html).toContain("<h1>Post</h1>")
    const match =
      /<meta property="og:image" content="https:\/\/example\.com(\/_hamur\/og\/og\/a\.[0-9a-f]{8}\.svg\?p=[A-Za-z0-9_-]+(?:&amp;|&)s=[0-9a-f]{64})"/.exec(
        html,
      )
    expect(match).not.toBeNull()
    expect(html).toContain('<meta property="og:image:type" content="image/svg+xml"')
    const response = await app.fetch(match![1]!.replaceAll("&amp;", "&"))
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("image/svg+xml")
    expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable")
    const svg = await response.text()
    expect(svg).toContain("<foreignObject")
    expect(svg).toContain('<h1 style="font:700 72px sans-serif">A &lt;b&gt;</h1>')
  })

  test("a URL signed with the secret passes the signature check", async () => {
    const url = await signed("og/a")
    const response = await app.fetch(`${url.pathname}${url.search}`)
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("image/svg+xml")
  })

  test("a tampered or missing signature, or tampered props, answer 403 og-image: bad signature", async () => {
    const url = await signed("og/a")
    const s = url.searchParams.get("s")!
    const flipped = new URL(url)
    flipped.searchParams.set("s", `${s[0] === "0" ? "1" : "0"}${s.slice(1)}`)
    const unsigned = new URL(url)
    unsigned.searchParams.delete("s")
    const other = new URL(url)
    other.searchParams.set("p", encodeParams(["Post", { title: "B" }, 1200, 630]))
    for (const target of [flipped, unsigned, other]) {
      const response = await app.fetch(`${target.pathname}${target.search}`)
      expect(response.status).toBe(403)
      expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8")
      expect(await response.text()).toBe("og-image: bad signature")
    }
  })

  test("the preview .html is not served outside hamur dev, even signed", async () => {
    const url = await signed("og/a", "html")
    expect((await app.fetch(`${url.pathname}${url.search}`)).status).toBe(404)
  })

  test("HAMUR_OG_SECRET is in no client file and in no page", async () => {
    for (const file of await filesBelow(join(app.root, ".output/public")))
      expect((await readFile(file)).includes(SECRET)).toBe(false)
    expect(await app.html("/og/a")).not.toContain(SECRET)
  })
})
