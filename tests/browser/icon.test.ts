import { afterAll, beforeAll, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { files, TEST_COLLECTION } from "../conformance/modules/icon.ts"
import type { ModuleLibrary } from "../conformance/module-runner.ts"
import {
  browserDescribe,
  browserTest,
  dev,
  editFile,
  LIBRARIES,
  libraryDescribe,
  type Page,
  previewChanged,
  SERVER_TIMEOUT,
} from "./runner.ts"
import { withUse } from "../utils/config.ts"

/** Each `<svg>` under `<main>` as its elements, their namespace, attributes and text; comments and Solid's `_hk` are hydration bookkeeping. */
const SHAPE = `(root) => {
  const walk = (node) => {
    if (node.nodeType === 3) return node.data === "" ? null : node.data;
    if (node.nodeType !== 1) return null;
    const attrs = [...node.attributes].filter((attribute) => attribute.name !== "_hk").map((attribute) => [attribute.name, attribute.value]).sort();
    return { tag: node.localName, ns: node.namespaceURI, attrs, children: [...node.childNodes].map(walk).filter((child) => child !== null) };
  };
  return [...root.querySelectorAll("main svg")].filter((svg) => !svg.parentElement.closest("svg")).map(walk);
}`

const shapesOf = (page: Page, html?: string) =>
  page.evaluate<unknown[]>(
    html === undefined
      ? `(${SHAPE})(document)`
      : `(${SHAPE})(new DOMParser().parseFromString(${JSON.stringify(html)}, "text/html"))`,
  )

const FETCHED = ["a", "b", "c"]

const HOOK = `hooks: { "icon:collections": (collections) => { collections.test = ${JSON.stringify(TEST_COLLECTION)}; } }, `

const prepared =
  (library: string, icon = "") =>
  async (root: string) => {
    await editFile(
      root,
      "hamur.config.ts",
      (config) =>
        'import icon from "@hamur/icon";\n' +
        withUse(config, `icon({ aliases: { logo: "test:dot" }${icon} })`).replace("app: {", `${HOOK}app: {`),
    )
    for (const [path, content] of Object.entries(files(library as ModuleLibrary))) {
      await mkdir(dirname(join(root, path)), { recursive: true })
      await writeFile(join(root, path), content)
    }
  }

const iconRequests = (page: Page) => page.requests.filter((url) => new URL(url).pathname.includes("/_hamur/icons/"))

const openFetchPage = async (page: Page) => {
  await page.goto("/icon-fetch-nav")
  await page.waitForPage("Icon fetch nav", "/icon-fetch-nav")
  await page.settle()
  await page.click("Fetched icons")
  await page.waitForPage("Icon module", "/icon-fetch")
}

browserDescribe("@hamur/icon", () => {
  for (const library of LIBRARIES) {
    libraryDescribe(library, `conformance-${library} · preview with @hamur/icon`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "icon", prepared(library))
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `${library}-icon`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      browserTest(
        '<Icon name="test:dot" mode="svg"> hydrates the server\'s <svg> unchanged, with no mismatch',
        target,
        async (page) => {
          const html = await (await fetch(new URL("/icon-svg", page.origin))).text()
          const ssr = await shapesOf(page, html)
          expect(ssr).toHaveLength(1)
          await page.goto("/icon-svg")
          await page.waitForPage("Icon module", "/icon-svg")
          await page.settle()
          expect(await shapesOf(page)).toEqual(ssr)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "a client navigation to a page with a scanned icon draws it from the client bundle with no /_hamur/icons/ request",
        target,
        async (page) => {
          await page.goto("/icon-nav")
          await page.waitForPage("Icon nav", "/icon-nav")
          await page.settle()
          expect(await shapesOf(page)).toEqual([])
          await page.click("Scanned icon")
          await page.waitForPage("Icon module", "/icon-scanned")
          await page.settle()
          expect(await shapesOf(page)).toHaveLength(1)
          expect(
            await page.evaluate<number>(
              `document.querySelectorAll('main svg[data-hamur-icon="test:dot"] circle').length`,
            ),
          ).toBe(1)
          expect(page.requests.filter((url) => new URL(url).pathname.includes("/_hamur/icons/"))).toEqual([])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "three icons of one prefix on a client-navigated page are one /_hamur/icons/ request, and each draws when it arrives",
        target,
        async (page) => {
          await openFetchPage(page)
          await page.waitFor(
            () => page.evaluate<number>(`document.querySelectorAll('main svg[data-hamur-icon] circle').length`),
            (count) => count === 3,
            "the three fetched icons",
          )
          const asked = iconRequests(page)
          expect(asked).toHaveLength(1)
          const url = new URL(asked[0]!)
          expect(url.pathname.endsWith("/_hamur/icons/test.json")).toBe(true)
          expect(url.searchParams.get("icons")!.split(",").sort()).toEqual(FETCHED)
          expect(
            await page.evaluate<string[]>(
              `[...document.querySelectorAll("main svg")].map((svg) => svg.getAttribute("data-hamur-icon") + ":" + svg.querySelector("circle").getAttribute("r"))`,
            ),
          ).toEqual(["test:a:4", "test:b:5", "test:c:7"])
          expect(
            await page.evaluate<number>(
              `Object.keys(sessionStorage).filter((key) => key.startsWith("hamur:icon:")).length`,
            ),
          ).toBe(3)
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "the fetched icons come from sessionStorage on the next visit, with no request",
        target,
        async (page) => {
          await openFetchPage(page)
          await page.waitFor(
            () => page.evaluate<number>(`document.querySelectorAll('main svg[data-hamur-icon] circle').length`),
            (count) => count === 3,
            "the three fetched icons",
          )
          await page.goto("/icon-fetch-nav")
          await page.waitForPage("Icon fetch nav", "/icon-fetch-nav")
          await page.settle()
          const before = iconRequests(page).length
          await page.click("Fetched icons")
          await page.waitForPage("Icon module", "/icon-fetch")
          await page.waitFor(
            () => page.evaluate<number>(`document.querySelectorAll('main svg[data-hamur-icon] circle').length`),
            (count) => count === 3,
            "the three cached icons",
          )
          expect(iconRequests(page)).toHaveLength(before)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("two CSS-mode Icons of one name keep one rule after hydration", target, async (page) => {
        await page.goto("/icon-css")
        await page.waitForPage("Icon module", "/icon-css")
        await page.settle()
        const rules = await page.evaluate<number>(
          `[...document.querySelectorAll("style")].map((style) => style.textContent).join("\\n").split(".i-test\\\\:dot").length - 1`,
        )
        expect(rules).toBe(1)
        expect(page.problems()).toEqual([])
      })
    })
  }

  for (const library of LIBRARIES) {
    libraryDescribe(library, `conformance-${library} · dev with icon.provider "none"`, () => {
      let server: Awaited<ReturnType<typeof dev>> | undefined
      beforeAll(async () => {
        server = await dev(library, prepared(library, ', provider: "none"'))
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-icon-none`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        'provider "none" makes no /_hamur/icons/ request and each missing icon logs once',
        target,
        async (page) => {
          await openFetchPage(page)
          await page.settle()
          await Bun.sleep(300)
          expect(iconRequests(page)).toEqual([])
          expect(await page.evaluate<number>(`document.querySelectorAll("main svg[data-hamur-icon]").length`)).toBe(3)
          expect(await page.evaluate<number>(`document.querySelectorAll("main svg circle").length`)).toBe(0)
          const logged = page.console
            .filter((entry) => entry.text.includes('icon.provider is "none"'))
            .map((entry) => entry.text)
          expect(logged.sort()).toEqual(
            FETCHED.map(
              (name) => `[icon] icon.provider is "none": "test:${name}" is not in the payload or the client bundle`,
            ),
          )
        },
      )

      browserTest(
        '<Icon name="MyLogo"> draws an empty icon and logs the bad-name warning once in dev, for both modes (html: once in the server output)',
        target,
        async (page) => {
          await page.goto("/icon-badname")
          await page.waitForPage("Icon module", "/icon-badname")
          await page.settle()
          expect(
            await page.evaluate<number>(`document.querySelectorAll('main svg[data-hamur-icon="MyLogo"]').length`),
          ).toBe(1)
          expect(
            await page.evaluate<number>(`document.querySelectorAll("main svg circle, main svg path").length`),
          ).toBe(0)
          const message =
            '[icon] Icon name "MyLogo" is not "prefix:name" or "i-prefix-name"; import a component, or put the SVG in a custom collection'
          // In dev the html client also renders the first page (the hydration report), and the dev console forwards its warning as `[browser] …`.
          if (library === "html")
            expect(
              target
                .output()
                .split("\n")
                .filter((line) => line.includes(message) && !line.includes("[browser] ")),
            ).toHaveLength(1)
          else
            expect(
              page.console.filter((entry) => entry.text.includes('Icon name "MyLogo"')).map((entry) => entry.text),
            ).toEqual([message])
        },
      )

      browserTest("icon.aliases draws the aliased icon after hydration with no request", target, async (page) => {
        const html = await (await fetch(new URL("/icon-alias", page.origin))).text()
        const ssr = await shapesOf(page, html)
        expect(ssr).toHaveLength(1)
        await page.goto("/icon-alias")
        await page.waitForPage("Icon module", "/icon-alias")
        await page.settle()
        expect(await shapesOf(page)).toEqual(ssr)
        expect(iconRequests(page)).toEqual([])
      })
    })
  }
})
