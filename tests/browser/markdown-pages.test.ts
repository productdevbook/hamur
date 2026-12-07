import { afterAll, beforeAll, describe, expect } from "bun:test"
import { browserDescribe, browserTest, dev, eachPreview, LIBRARIES, SERVER_TIMEOUT, type Page } from "./runner.ts"

/** What a reader sees of the page: the title, the heading and its id, and the text and links of the element holding the heading. */
const snapshot = (page: Page) =>
  page.evaluate<unknown>(`(() => {
    const heading = document.querySelector(${JSON.stringify(`#${page.rootId} h1`)});
    const around = heading?.parentElement;
    return {
      title: document.title,
      heading: heading && [heading.id, heading.textContent],
      text: around ? around.innerText.split("\\n").map((line) => line.trim()).filter(Boolean) : [],
      links: around ? [...around.querySelectorAll("a")].map((link) => [link.textContent, link.getAttribute("href"), link.getAttribute("aria-current")]) : [],
    };
  })()`)

/** The text of each `.alert` and `.badge` under the root, whitespace collapsed; comments and hydration keys are not text. */
const COMPONENT_TEXT = `(root) => [...root.querySelectorAll(".alert, .badge")].map((node) => node.textContent.replace(/\\s+/g, " ").trim())`

const componentText = (page: Page, html?: string) =>
  page.evaluate<string[]>(
    html === undefined
      ? `(${COMPONENT_TEXT})(document.getElementById(${JSON.stringify(page.rootId)}))`
      : `(${COMPONENT_TEXT})(new DOMParser().parseFromString(${JSON.stringify(html)}, "text/html").getElementById(${JSON.stringify(page.rootId)}))`,
  )

/** The text of the layout's table of contents line. */
const tocText = (page: Page) =>
  page.evaluate<string | undefined>(
    `[...document.querySelectorAll("p")].find((node) => node.textContent.startsWith("Toc: "))?.textContent`,
  )

const waitForToc = (page: Page, text: string) =>
  page.waitFor(
    () => tocText(page),
    (value) => value === text,
    `the layout's "${text}"`,
  )

const TOC_TEST =
  "/docs-intro's layout reads useMarkdownPage(), and its table of contents follows a client navigation to /docs-guide and back"

const MDX_LIBRARIES = ["react", "preact", "vue", "solid"]

async function followToc(page: Page, mdx: boolean): Promise<void> {
  await page.goto("/docs-intro")
  await page.waitForPage("Docs intro", "/docs-intro")
  await waitForToc(page, "Toc: First section|Second section")
  await page.click("Docs guide")
  await page.waitForPage("Docs guide", "/docs-guide")
  await waitForToc(page, "Toc: Install|Usage")
  await page.waitForServerTitle("/docs-guide")
  await page.click("Docs intro")
  await page.waitForPage("Docs intro", "/docs-intro")
  await waitForToc(page, "Toc: First section|Second section")
  await page.waitForServerTitle("/docs-intro")
  if (mdx)
    expect(
      await page.evaluate<string | undefined>(
        `(() => { const h3 = document.querySelector("h3"); return h3 && getComputedStyle(h3).backgroundColor })()`,
      ),
    ).toBe("rgb(255, 255, 255)")
  expect(page.documents).toHaveLength(1)
  expect(page.console.filter((entry) => /mismatch|no component/i.test(entry.text))).toEqual([])
  expect(page.problems()).toEqual([])
}

browserDescribe("Markdown pages", () => {
  eachPreview((library, target) => {
    browserTest(
      "/about (about.md) is the same after hydration and after a client navigation, with its frontmatter title and no mismatch",
      target,
      async (page) => {
        await page.goto("/about")
        const direct = await snapshot(page)
        expect(direct).toMatchObject({ title: "About · Conformance", heading: ["about", "About"] })
        await page.click("Home")
        await page.waitForPage("Home", "/")
        await page.click("About")
        await page.waitForPage("About", "/about")
        await page.waitForServerTitle("/about")
        expect(await snapshot(page)).toEqual(direct)
        await page.click("Calls")
        await page.waitForPage("Calls", "/calls")
        expect(page.documents).toHaveLength(1)
        expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest(TOC_TEST, target, (page) => followToc(page, MDX_LIBRARIES.includes(library)))

    browserTest(
      "/md-components hydrates the app's Alert and Badge with the server's text, and its internal link navigates on the client",
      target,
      async (page) => {
        const html = await (await fetch(new URL("/md-components", page.origin))).text()
        const ssr = await componentText(page, html)
        expect(ssr.map((text) => text.replace(/ /g, ""))).toEqual(["HeadsupAlertbodywithNewinside.", "New"])
        await page.goto("/md-components")
        await page.waitForPage("Markdown components", "/md-components")
        expect(await componentText(page)).toEqual(ssr)
        await page.click("Markdown about")
        await page.waitForPage("About", "/about")
        expect(page.documents).toHaveLength(1)
        expect(page.console.filter((entry) => /mismatch|hydrat|no component/i.test(entry.text))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })
})

browserDescribe("Markdown pages in hamur dev", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · dev`, () => {
      let server: Awaited<ReturnType<typeof dev>>
      beforeAll(async () => void (server = await dev(library)), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      browserTest(
        TOC_TEST,
        { label: `${library}-dev`, origin: () => server.origin, output: () => server?.output() ?? "" },
        (page) => followToc(page, MDX_LIBRARIES.includes(library)),
      )
    })
  }
})
