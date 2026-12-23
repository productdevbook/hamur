import { afterAll, beforeAll, expect } from "bun:test"
import { writeManyPages } from "../utils/many-pages.ts"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

type Server = Awaited<ReturnType<typeof previewFixture>>

const order = (page: Page) => page.evaluate<string[]>("globalThis.__order")

const plugin = (name: string, before = "") => `import { definePlugin } from "hamur/app";
${before}
(globalThis.__order ??= []).push("${name}");
export default definePlugin(() => { globalThis.__order.push("${name} runs"); });
`

browserDescribe("the core of an app of many pages", () => {
  let server: Server | undefined
  beforeAll(async () => {
    server = await previewFixture("basic-react", "core", (root) =>
      writeManyPages(root, {
        "app/plugins/a.client.js": plugin("plugin a", 'import { part9 } from "../parts/part9.js"; part9();'),
        "app/plugins/b.client.js": plugin("plugin b"),
      }),
    )
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "react-core", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest("the plugins' modules run first, then the root's and the page's", target, async (page) => {
    await page.goto("/p1")
    await page.waitForText("page 1")
    await page.settle()
    const ran = await order(page)
    const at = (name: string) => {
      expect(ran.filter((other) => other === name)).toHaveLength(1)
      return ran.indexOf(name)
    }
    expect(ran.slice(0, 3)).toEqual(["part9", "plugin a", "plugin b"])
    expect(at("plugin a runs")).toBeLessThan(at("plugin b runs"))
    expect(at("part0")).toBeLessThan(at("root"))
    expect(at("part1")).toBeLessThan(at("page1"))
    expect(await page.evaluate<string>("getComputedStyle(document.querySelector('h1')).color")).toBe("rgb(4, 5, 6)")
    expect(page.problems()).toEqual([])
  })

  browserTest("a navigation loads the page's own chunk alone", target, async (page) => {
    await page.goto("/")
    await page.settle()
    await page.click("one")
    await page.waitForText("page 1")
    expect(page.documents).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })
})

const WAITING: Record<string, string> = {
  "a page": 'const { default: Page } = await import("../pages/p1.jsx"); globalThis.__awaited = typeof Page;',
  "a component": 'const { default: Box } = await import("../Box.jsx"); globalThis.__awaited = typeof Box;',
  "a module that uses the app's own":
    'const { late } = await import("../late.js"); globalThis.__awaited = typeof late;',
}

browserDescribe("a client plugin with a top-level await", () => {
  for (const [name, code] of Object.entries(WAITING)) {
    let server: Server | undefined
    beforeAll(async () => {
      server = await previewFixture("basic-react", `core-await-${Object.keys(WAITING).indexOf(name)}`, (root) =>
        writeManyPages(root, {
          "app/plugins/a.client.js": plugin("plugin a", code),
          "app/plugins/b.client.js": plugin(
            "plugin b",
            'import Page from "../pages/p2.jsx"; globalThis.__page = typeof Page;',
          ),
          "app/Box.jsx": 'import { part2 } from "./parts/part2.js";\nexport default () => <b>{part2()}</b>;\n',
          "app/late.js": 'import { part3 } from "./parts/part3.js";\nexport const late = () => part3();\n',
        }),
      )
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "react-core-await", origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest(`on the import() of ${name} starts, beside a plugin that imports a page`, target, async (page) => {
      await page.goto("/p1")
      await page.settle()
      expect(await page.evaluate<string>("globalThis.__awaited")).toBe("function")
      await page.click("part 1 part 4 part 12 0")
      await page.waitForText("part 1 part 4 part 12 1")
      const ran = await order(page)
      expect(ran.indexOf("plugin b")).toBeLessThan(ran.indexOf("root"))
      expect(page.problems()).toEqual([])
    })
  }
})
