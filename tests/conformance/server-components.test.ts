import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { stringify } from "../../packages/hamur/src/shared/serialize.ts"
import { buildFixture, type Fixture } from "../utils/app.ts"

const LIBRARIES = ["preact", "vue", "svelte", "solid", "html"] as const
const COMPONENT = "HAMUR_HEAVY_MARKER_595"
const PAGE = "HAMUR_PAGE_MARKER_595"
const READ = "HAMUR_READ_MARKER_595"
const SIDE = "HAMUR_SIDE_MARKER_595"
const heavyModule = async (root: string): Promise<void> => {
  await Bun.write(
    join(root, "app/heavy.ts"),
    `export const HEAVY = ${JSON.stringify(`${COMPONENT}${"x".repeat(200 * 1024)}`)};\n`,
  )
}

async function filesHolding(dir: string, text: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if ((await readFile(path, "utf8")).includes(text)) found.push(path)
  }
  return found
}

/** The markup the libraries add for their own hydration (comments, Solid's `_hk`) is not what the fixtures compare. */
const plain = (html: string) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/ _hk=[^\s>]+/g, "")
const propsQuery = (props: Record<string, unknown>) => `props=${encodeURIComponent(stringify(props, "props"))}`
const asDocument = { headers: { accept: "text/html" } }

for (const library of LIBRARIES) {
  describe(`server-only components · ${library}`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await buildFixture(`server-components-${library}`, { prepare: heavyModule })
    }, 120_000)
    afterAll(() => app?.close())

    test("the component and its 200 KB import are in the server build only", async () => {
      expect(await filesHolding(join(app.root, ".output/public"), COMPONENT)).toEqual([])
      expect((await filesHolding(join(app.root, ".output/server"), COMPONENT)).length).toBeGreaterThan(0)
    })

    test("the page renders the component inline inside hamur-component", async () => {
      const html = plain(await app.html("/"))
      expect(html).toMatch(/<hamur-component[^>]*\bname="Highlight"[^>]*\buid="[^"]+"/)
      expect(html).toMatch(
        /<hamur-component[^>]*>\s*<pre[^>]*data-lang="ts"[^>]*><code>const a = 1<\/code><\/pre>\s*<\/hamur-component>/,
      )
    })

    test("GET /_hamur/components/Highlight answers its html as JSON", async () => {
      const response = await app.fetch(`/_hamur/components/Highlight?${propsQuery({ code: "a < b", lang: "js" })}`)
      expect(response.status).toBe(200)
      expect(response.headers.get("content-type")).toContain("application/json")
      const text = await response.text()
      expect(text).not.toContain("<")
      const body = JSON.parse(text)
      expect(body.css).toEqual([])
      expect(plain(body.html)).toMatch(/^\s*<pre[^>]*data-lang="js"[^>]*><code>a &lt; b<\/code><\/pre>\s*$/)
    })

    test("an unknown name answers 404", async () => {
      const response = await app.fetch("/_hamur/components/Nope")
      expect(response.status).toBe(404)
      expect((await response.json()).message).toBe("Unknown server-only component Nope")
    })

    test("a function prop fails the page's server render", async () => {
      expect((await app.fetch("/function-prop", asDocument)).status).toBe(500)
    })

    if (library !== "html") {
      test("children fail the page's server render", async () => {
        expect((await app.fetch("/children", asDocument)).status).toBe(500)
      })
    }
  })

  describe(`server-only pages · ${library}`, () => {
    let app: Fixture

    beforeAll(async () => {
      app = await buildFixture(`server-only-pages-${library}`, { prepare: heavyModule })
    }, 120_000)
    afterAll(() => app?.close())

    test("the page, its 200 KB import, the function it reads and a side-effect import are in the server build only", async () => {
      for (const marker of [PAGE, COMPONENT, READ, SIDE]) {
        expect(await filesHolding(join(app.root, ".output/public"), marker)).toEqual([])
        expect((await filesHolding(join(app.root, ".output/server"), marker)).length).toBeGreaterThan(0)
      }
    })

    test("the server renders the page inside hamur-component, the layout outside it", async () => {
      const html = await app.html("/terms")
      expect(html).toMatch(
        /<hamur-component[^>]*\bname="page:terms"[^>]*\buid="[^"]+"[^>]*\bdata-hamur-page(?:="")?(?=[\s>])/,
      )
      const shown = plain(html)
      expect(shown).toContain(`<h1>${PAGE}</h1>`)
      expect(shown).toContain(`<p>${READ}</p>`)
      const button = html.indexOf('id="layout-count"')
      expect(button).toBeGreaterThan(-1)
      expect(button).toBeLessThan(html.indexOf("<hamur-component"))
    })

    test("a page importing node:fs and a side-effect module builds, and renders on the server", async () => {
      expect(plain(await app.html("/disk"))).toMatch(
        new RegExp(`<hamur-component[^>]*name="page:disk"[^>]*>\\s*<h1>Disk found ${SIDE}</h1>`),
      )
    })

    test("each URL of a dynamic server-only page renders its own markup", async () => {
      expect(plain(await app.html("/docs/a"))).toContain("<h1>Doc a</h1>")
      expect(plain(await app.html("/docs/b"))).toContain("<h1>Doc b</h1>")
    })

    test("a server-only page is not a server-only component: the components endpoint does not render it", async () => {
      const response = await app.fetch(`/_hamur/components/${encodeURIComponent("page:terms")}`)
      expect(response.status).toBe(404)
      expect(await response.text()).not.toContain(PAGE)
    })
  })
}
