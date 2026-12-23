import { afterAll, beforeAll, describe, expect } from "bun:test"
import { rename, unlink } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, devFixture, devPlayground, editFile, SERVER_TIMEOUT } from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

const PAGE = "app/pages/index.ts"
const LAYOUT = "app/layouts/default.ts"

/** A page, layout or app module edit of the html adapter renders the tree again in place. */
browserDescribe("html HMR", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "html-playground", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest("an <h1> edit of the page shows without a document request and keeps window", target, async (page) => {
      await page.goto("/")
      await page.evaluate("window.__hamurMarker = 1")

      await editFile(server.root, PAGE, (source) => source.replace("<h1>Hamur HTML</h1>", "<h1>Hamur HTML edited</h1>"))
      await page.waitFor(
        () => page.heading(),
        (heading) => heading === "Hamur HTML edited",
        "the edited <h1>",
      )
      expect(await page.evaluate("window.__hamurMarker")).toBe(1)
      expect(page.documents).toHaveLength(1)

      await page.click("About")
      await page.waitForPage("About", "/about")
      await page.click("Home")
      await page.waitForPage("Hamur HTML edited", "/")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest("a layout edit shows without a document request and keeps window", target, async (page) => {
      await page.goto("/")
      await page.evaluate("window.__hamurMarker = 1")

      await editFile(server.root, LAYOUT, (source) =>
        source.replace("<header>Layout</header>", "<header>Layout edited</header>"),
      )
      await page.waitForText("Layout edited")
      expect(await page.evaluate("window.__hamurMarker")).toBe(1)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })

    browserTest("a throw in the edited page reloads the document", target, async (page) => {
      const original = await Bun.file(join(server.root, PAGE)).text()
      await page.goto("/")
      await editFile(server.root, PAGE, (source) =>
        source.replace(
          "const route = useRoute()",
          `const route = useRoute()\n  if (globalThis.document) throw new Error("hot boom")`,
        ),
      )
      await page.waitFor(
        async () => page.documents.length,
        (count) => count > 1,
        "a reload after the render error",
      )
      await Bun.write(join(server.root, PAGE), original)
    })
  })
})

/** `hamur dev` keeps its reload client on a script-free page, so an edit reloads it. */
browserDescribe("html script-free pages · dev", () => {
  describe("conformance-html · meta.scripts: false", () => {
    let server: Awaited<ReturnType<typeof dev>>
    beforeAll(async () => void (server = await dev("html")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "html-script-free-dev", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest("the dev client does not start the app on it", target, async (page) => {
      await page.gotoScriptFree("/script-free")
      expect(await page.heading()).toBe("Script free")
      expect(await page.evaluate(`document.querySelector('script[id="__hamur_payload"]')`)).toBeNull()

      expect(await page.evaluate(`document.querySelectorAll("script").length`)).toBeGreaterThan(0)
      expect(page.problems()).toEqual([])
    })

    browserTest("an edit of the page reloads the document", target, async (page) => {
      await page.gotoScriptFree("/script-free")
      await editFile(server.root, "app/pages/script-free.ts", (source) =>
        source.replace("<h1>Script free</h1>", "<h1>Script free edited</h1>"),
      )
      await page.waitFor(
        () => page.heading(),
        (heading) => heading === "Script free edited",
        "the edited <h1>",
      )
      expect(page.documents.length).toBeGreaterThan(1)
    })

    browserTest("an edit of its layout reloads the document", target, async (page) => {
      await page.gotoScriptFree("/script-free")
      await editFile(server.root, "app/layouts/default.ts", (source) =>
        source.replace("<header>", "<header data-edited>"),
      )
      await page.waitFor(
        () => page.evaluate(`Boolean(document.querySelector("header[data-edited]"))`),
        Boolean,
        "the edited layout",
      )
    })
  })

  describe("conformance-html · app.scripts: false", () => {
    let server: Awaited<ReturnType<typeof dev>>
    beforeAll(
      async () =>
        void (server = await dev("html", async (root) => {
          await Bun.write(
            join(root, "hamur.config.ts"),
            `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", islands: true, app: { scripts: false } }));\n`,
          )
        })),
      SERVER_TIMEOUT,
    )
    afterAll(() => server?.stop())
    const target = { label: "html-no-scripts-dev", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest("an edit of the page reloads the document", target, async (page) => {
      await page.gotoScriptFree("/about")
      expect(await page.heading()).toBe("About")

      await editFile(server.root, "app/pages/about.md", (source) => source.replace("# About\n", "# About edited\n"))
      await page.waitFor(
        () => page.heading(),
        (heading) => heading === "About edited",
        "the edited <h1>",
      )
      expect(page.documents.length).toBeGreaterThan(1)
    })
  })
})

browserDescribe("hamur dev, page metadata", () => {
  let server: Awaited<ReturnType<typeof dev>>
  const file = "app/pages/metadata.ts"
  beforeAll(async () => {
    server = await devFixture("page-reads-html", "metadata", async (root) => {
      await Bun.write(
        join(root, file),
        `export const meta = { layout: false, head: { title: "First title" } }
export default function Metadata() { return "<h1>Body</h1>" }
`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "an edit of meta.head changes the open document and a body edit still updates in place",
    { label: "html-page-metadata", origin: () => server.origin, output: () => server?.output() ?? "" },
    async (page) => {
      await page.goto("/metadata")
      const title = page.title
      await page.waitFor(title, (value) => value.includes("First title"), "initial page title")
      await editFile(server.root, file, (text) => text.replace("First title", "Second title"))
      await page.waitFor(title, (value) => value.includes("Second title"), "updated page title")
      await page.waitForHotSocket()
      const before = page.documents.length
      await editFile(server.root, file, (text) => text.replace("Body", "Updated"))
      await page.waitForPage("Updated", "/metadata")
      expect(page.documents).toHaveLength(before)
    },
  )
})

browserDescribe("hamur dev, a removed page", () => {
  let server: Awaited<ReturnType<typeof dev>>
  const file = "app/pages/items/demo.ts"
  const moved = "app/pages/items/moved.ts"
  const source = (text: string) => `export default function Item() { return "<h1>${text}</h1>" }\n`
  beforeAll(async () => {
    server = await devFixture("page-reads-html", "removed", async (root) => {
      await Bun.write(join(root, "app/pages/items/[id].ts"), source("Fallback"))
      await Bun.write(join(root, file), source("Original"))
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "renaming and deleting the open page show its fallback without an error from the old route table",
    { label: "html-removed-page", origin: () => server.origin, output: () => server?.output() ?? "" },
    async (page) => {
      await page.goto("/items/demo")
      await page.waitForPage("Original", "/items/demo")
      await rename(join(server.root, file), join(server.root, moved))
      await page.waitForPage("Fallback", "/items/demo")
      await page.settle()
      await page.goto("/items/moved")
      await page.waitForPage("Original", "/items/moved")
      await unlink(join(server.root, moved))
      await page.waitForPage("Fallback", "/items/moved")
      await page.settle()
      await Bun.write(join(server.root, moved), source("Restored"))
      await page.waitForPage("Restored", "/items/moved")
      expect(server.output()).not.toMatch(/ENOENT|Could not resolve/)
      expect(page.problems()).toEqual([])
    },
  )
})
