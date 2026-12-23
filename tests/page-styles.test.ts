import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture, type FixtureOptions } from "./utils/app.ts"

const LIBRARIES = ["react", "vue", "svelte"] as const
const BUILD = 60_000
/** One declaration of each stylesheet of the fixture, minified: Card's, the CSS module Badge's composes from, Badge's own and the page's. */
const SHEETS = ["padding-top:11px", "letter-spacing:3px", "color:green", "padding-bottom:5px"]
/** The same for the `<style>` blocks of Card, Badge and the page. */
const BLOCKS = ["text-indent:13px", "text-indent:17px", "text-indent:19px"]
const rulesOf = (library: string) => (library === "react" ? SHEETS : [...SHEETS, ...BLOCKS])

/** The text of the stylesheets a document links, in order. */
async function linkedCss({ root }: Fixture, html: string): Promise<string> {
  const urls = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(([, url]) => url!)
  const texts = await Promise.all(urls.map((url) => Bun.file(join(root, ".output/public", url)).text()))
  return texts
    .join("\n")
    .replace(/\s+/g, "")
    .replace(/#008000|rgb\(0,128,0\)/g, "green")
}

/** Without the scope of a `.vue` or `.svelte` file, which its path decides. */
const unscoped = (css: string) => css.replace(/\[data-v-[^\]]+\]|\.svelte-[a-z0-9]+/g, "")

const missing = (css: string, rules: readonly string[]) => rules.filter((rule) => !css.includes(rule))

function classesOf(html: string): string[] {
  const body = html.slice(html.indexOf("<body"))
  return [
    ...new Set([...body.matchAll(/\sclass="([^"]+)"/g)].flatMap(([, names]) => names!.split(/\s+/).filter(Boolean))),
  ]
}

const open: Fixture[] = []
async function fixture(library: string, options?: FixtureOptions): Promise<Fixture> {
  const built = await buildFixture(`page-styles-${library}`, options)
  open.push(built)
  return built
}
afterAll(() => Promise.all(open.map((entry) => entry.close())))

describe.each(LIBRARIES)("the stylesheets of a page whose file stays out of the browser: %s", (library) => {
  let app: Fixture
  beforeAll(async () => void (app = await fixture(library)), BUILD)

  test.each(["/", "/terms"])(
    "%s links every stylesheet its components use, and each class it renders has a rule",
    async (path) => {
      const html = await app.html(path)
      const css = await linkedCss(app, html)
      expect(missing(css, rulesOf(library))).toEqual([])
      const classes = classesOf(html)
      expect(classes).toContain("card")
      expect(classes.filter((name) => !css.includes(`.${name}`))).toEqual([])
      expect(css.lastIndexOf("padding-bottom:5px")).toBeGreaterThan(css.lastIndexOf("padding-bottom:29px"))
    },
  )

  test("a server-only page links what the same page links when it hydrates, in the same order", async () => {
    const [terms, full] = await Promise.all(
      ["/terms", "/full"].map(async (path) => linkedCss(app, await app.html(path))),
    )
    expect(unscoped(terms!)).toBe(unscoped(full!))
  })

  test("no client file holds the code of either page", async () => {
    const dir = join(app.root, ".output/public")
    const scripts = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith(".js"))
    expect(scripts.length).toBeGreaterThan(0)
    for (const name of scripts) {
      const text = await Bun.file(join(dir, name)).text()
      expect(text, name).not.toContain("HAMUR_ISLAND_PAGE_MARKER")
      expect(text, name).not.toContain("HAMUR_SERVER_PAGE_MARKER")
    }
  })

  test(
    "app.scripts: false links them too",
    async () => {
      const bare = await fixture(library, { config: { app: { scripts: false } } })
      for (const path of ["/", "/terms"])
        expect(missing(await linkedCss(bare, await bare.html(path)), rulesOf(library)), path).toEqual([])
    },
    BUILD,
  )

  test(
    "a prerendered page links them",
    async () => {
      const written = await fixture(library, { preset: "static", config: { prerender: { routes: ["/", "/terms"] } } })
      for (const file of ["index.html", "terms/index.html"]) {
        const html = await Bun.file(join(written.root, ".output/public", file)).text()
        expect(missing(await linkedCss(written, html), rulesOf(library)), file).toEqual([])
      }
    },
    BUILD,
  )
})

test(
  'an island with on="only" brings its own stylesheet, and the page module does not list it',
  async () => {
    const app = await fixture("react", {
      prepare: async (root) => {
        await Bun.write(join(root, "app/islands/only.css"), ".only { padding-left: 37px; }\n")
        await Bun.write(
          join(root, "app/islands/Only.tsx"),
          `import "./only.css"\n\nexport default function Only() {\n  return <p className="only">Only</p>\n}\n`,
        )
        await Bun.write(
          join(root, "app/pages/only.tsx"),
          `import { Island } from "@hamur/adapter-react"\nimport Only from "../islands/Only.tsx"\n\nexport const meta = { hydrate: "islands" }\n\nexport default function Page() {\n  return <Island component={Only} props={{}} on="only" fallback={<p>Wait</p>} />\n}\n`,
        )
      },
    })
    const css = await linkedCss(app, await app.html("/only"))
    expect(css.split("padding-left:37px")).toHaveLength(2)
    const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as {
      routes: Record<string, { css: string[] }>
    }
    expect(manifest.routes["only"]!.css).toEqual([])
    const html = await app.html("/only")
    const [href] = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(([, url]) => url!)
    const preload = html.indexOf(`<link rel="preload" as="style" href="${href}"`)
    expect(preload).toBeGreaterThan(-1)
    expect(preload).toBeLessThan(html.indexOf('<script type="importmap"'))
  },
  BUILD,
)

test(
  "an island page links the rules of a server-rendered island once, in its own stylesheet, which names the island's",
  async () => {
    const app = await fixture("react", {
      prepare: async (root) => {
        await Bun.write(join(root, "app/islands/tabs.css"), ".tabs { padding-left: 41px; }\n")
        await Bun.write(
          join(root, "app/islands/Tabs.tsx"),
          `import "./tabs.css"\n\nexport default function Tabs() {\n  return <p className="tabs">Tabs</p>\n}\n`,
        )
        await Bun.write(join(root, "app/pages/tabs.css"), ".tabs { padding-left: 43px; }\n")
        await Bun.write(
          join(root, "app/pages/tabs.tsx"),
          `import { Island } from "@hamur/adapter-react"\nimport Tabs from "../islands/Tabs.tsx"\nimport "./tabs.css"\n\nexport const meta = { hydrate: "islands" }\n\nexport default function Page() {\n  return <Island component={Tabs} props={{}} on="load" />\n}\n`,
        )
      },
    })
    const html = await app.html("/tabs")
    const css = await linkedCss(app, html)
    expect(css.split("padding-left:41px")).toHaveLength(2)
    expect(css.indexOf("padding-left:43px")).toBeGreaterThan(css.indexOf("padding-left:41px"))
    const manifest = (await Bun.file(join(app.root, ".output/server/manifest.json")).json()) as {
      islands: { chunks: Record<string, { css: string[] }> }
    }
    const island = manifest.islands.chunks["islands/Tabs"]!.css[0]
    expect(html).toContain(`data-hamur-holds="${island}"`)
    expect(html).not.toContain(`href="${island}"`)
  },
  BUILD,
)
