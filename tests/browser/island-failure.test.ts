import { afterAll, beforeAll, expect } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

interface IslandErrorRecord {
  source: string
  island: string | null
  message: string
  cause: string | null
}

const islandSelector = (name: string) => `hamur-island[component$=${JSON.stringify(`islands/${name}`)}]`

/** In `root`, the island's HTML, or the outer HTML of its element `part` matches. */
const htmlIn = (root: string, name: string, part?: string) =>
  `((island) => ${part ? `island?.querySelector(${JSON.stringify(part)})?.outerHTML` : "island?.innerHTML"} ?? null)(${root}.querySelector(${JSON.stringify(islandSelector(name))}))`

/** The island's HTML in the document the server sends for the page's URL. */
const sentHTML = (page: Page, name: string, part?: string) =>
  page.evaluate<string | null>(
    `fetch(location.href).then((response) => response.text()).then((text) => ${htmlIn(`new DOMParser().parseFromString(text, "text/html")`, name, part)})`,
  )

const liveHTML = (page: Page, name: string, part?: string) =>
  page.evaluate<string | null>(htmlIn("document", name, part))

/** Clicks the button until its text leaves `start`, which only a live button does. */
const counts = (page: Page, id: string, start: string) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
      ),
    (text) => text !== null && text !== start,
    `${id} to count from ${start}`,
  )

/** Records each `window` `error` event's message and its error's `cause`, from the document's start. */
const recordWindowErrors = (page: Page) =>
  page.session.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `globalThis.__windowErrors = []; addEventListener("error", (event) => globalThis.__windowErrors.push({ message: event.error?.message ?? String(event.message), cause: event.error?.cause instanceof Error ? event.error.cause.message : null }))`,
  })

const failureLine = (name: string, phase: string) => `Island ${name} failed to ${phase}`

const failedLines = (page: Page, name: string, phase = "hydrate") =>
  page.console.filter((entry) => entry.text.includes(failureLine(name, phase)))

/** The console holds the island's one failure line, logged with the thrown error as its `cause`. */
async function failsOnce(page: Page, name: string, cause: string, phase = "hydrate"): Promise<void> {
  await page.waitFor(
    async () => failedLines(page, name, phase).length,
    (count) => count > 0,
    `the failure line of ${name}`,
  )
  expect(failedLines(page, name, phase)).toHaveLength(1)
  const logged = await page.evaluate<Array<{ message: string; cause: string | null }>>(
    `globalThis.__windowErrors.filter((entry) => entry.message === ${JSON.stringify(failureLine(name, phase))})`,
  )
  expect(logged).toEqual([{ message: failureLine(name, phase), cause }])
}

/** The island's element holds the HTML of the document the server sent, or with `part` the outer HTML of that element of it. */
async function keepsServerHTML(page: Page, name: string, part?: string): Promise<void> {
  const sent = await sentHTML(page, name, part)
  expect(sent).toBeTruthy()
  await page.waitFor(
    () => liveHTML(page, name, part),
    (html) => html === sent,
    `the ${name} island to hold the server's HTML`,
  )
}

const heading = (page: Page) => page.evaluate<string | null>(`document.querySelector("h1")?.textContent ?? null`)

const islandErrors = (page: Page) =>
  page.evaluate<IslandErrorRecord[]>(`(globalThis.__islandErrors ?? []).filter((record) => record.source === "island")`)

const label = (library: string) => `${library[0]!.toUpperCase()}${library.slice(1)}`

for (const [host, fixture, libraries, working] of [
  ["react", "islands-react-hosts", ["vue", "svelte", "solid", "angular", "preact", "html"], ["html-counter", "Html 6"]],
  ["preact", "islands-host-preact", ["react", "solid"], ["react-counter", "React 1"]],
  ["solid", "islands-host-solid", ["react", "preact"], ["react-counter", "React 1"]],
  ["vue", "islands-host-vue", ["react", "svelte"], ["react-counter", "React 1"]],
  ["svelte", "islands-host-svelte", ["vue", "solid"], ["vue-counter", "Vue 1"]],
  ["angular", "islands-host-angular", ["react", "vue"], ["react-counter", "React 1"]],
  ["html", "islands-host-html", ["react", "svelte"], ["react-counter", "React 1"]],
] as const)
  browserDescribe(`a failing island on a ${host} page`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(fixture, `island-failure-${fixture}`, async (root) => {
        if (fixture !== "islands-react-hosts") return
        await mkdir(join(root, "node_modules/@acme"), { recursive: true })
        await symlink(join(root, "packages/solid-kit"), join(root, "node_modules/@acme/solid-kit"))
        await symlink(join(root, "packages/multi-kit"), join(root, "node_modules/@acme/multi-kit"))
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: fixture, origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest(
      `each broken island of ${libraries.join(", ")} keeps its server HTML and is reported once, and the page stays live`,
      target,
      async (page) => {
        await recordWindowErrors(page)
        await page.goto("/failing")
        const title = await page.evaluate<string>(`document.title`)
        const names = libraries.map((library) => `${library}/Broken`)
        for (const library of libraries) {
          // A svelte page renders a foreign island's element anew as it hydrates, so the island mounts and its element held no server HTML.
          if (host === "svelte") await failsOnce(page, `${library}/Broken`, `Broken ${library} island`, "mount")
          else {
            await failsOnce(page, `${library}/Broken`, `Broken ${library} island`)
            // Angular's hydration marks the nodes it adopted (`ngh`, `ng-version`, its comments) before the component throws.
            await keepsServerHTML(page, `${library}/Broken`, library === "angular" ? "#angular-broken" : undefined)
          }
        }
        await counts(page, working[0], working[1])
        if (host !== "html") await counts(page, "page-counter", "Page 0")
        const reported = await page.waitFor(
          () => islandErrors(page),
          (records) => records.length >= names.length,
          "app:error of every broken island",
        )
        expect(reported.map((record) => record.island).sort()).toEqual([...names].sort())
        for (const record of reported)
          expect(record.cause).toBe(`Broken ${record.island!.slice(0, record.island!.indexOf("/"))} island`)
        expect(await page.evaluate<string>(`location.pathname`)).toBe("/failing")
        expect(await page.evaluate<string>(`document.title`)).toBe(title)
        expect(await heading(page)).toBe("Failing")
        if (host !== "svelte")
          for (const library of libraries)
            expect(await page.evaluate<boolean>(`document.getElementById("${library}-broken") !== null`)).toBe(true)
      },
    )

    if (host === "react")
      browserTest("an island that throws a fatal error shows the error page", target, async (page) => {
        await recordWindowErrors(page)
        await page.goto("/fatal")
        await page.waitFor(
          () => page.evaluate<string>(`document.body.innerText`),
          (text) => text.includes("Fatal island") && !text.includes("Html fatal"),
          "the error page",
        )
        const reported = await islandErrors(page)
        expect(reported.map(({ island, message }) => [island, message])).toEqual([["html/Fatal", "Fatal island"]])
        expect(failedLines(page, "html/Fatal")).toEqual([])
      })
  })

for (const library of ["react", "preact", "vue", "svelte", "solid", "html"])
  browserDescribe(`a failing island on a ${library} island page`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(`islands-${library}`, `island-failure-islands-${library}`)
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: `islands-${library}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest("the broken island keeps its server HTML and the other island hydrates", target, async (page) => {
      await recordWindowErrors(page)
      await page.gotoScriptFree("/failing")
      const title = await page.evaluate<string>(`document.title`)
      await failsOnce(page, "BrowserBroken", `Broken ${library} island`)
      await keepsServerHTML(page, "BrowserBroken")
      await counts(page, "counter", `${label(library)} 1`)
      expect(await page.evaluate<string>(`location.pathname`)).toBe("/failing")
      expect(await page.evaluate<string>(`document.title`)).toBe(title)
      expect(await heading(page)).toBe("Failing")
      expect(await page.evaluate<boolean>(`document.getElementById("broken") !== null`)).toBe(true)
    })
  })

/** Clicks the one button `selector` finds until its text leaves the text it first showed, which only a live button does. */
async function countsIn(page: Page, selector: string): Promise<void> {
  const query = JSON.stringify(selector)
  const start = await page.waitFor(
    () => page.evaluate<string | null>(`document.querySelector(${query})?.textContent ?? null`),
    (text) => text !== null,
    `${selector} to show`,
  )
  expect(await page.evaluate<number>(`document.querySelectorAll(${query}).length`)).toBe(1)
  await page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.querySelector(${query}); if (!button) return null; button.click(); return button.textContent; })()`,
      ),
    (text) => text !== null && text !== start,
    `${selector} to count from ${start}`,
  )
}

for (const [runtime, fixture, inner, fullPage] of [
  ["an island page", "islands-html-preact", "#holder #svelte-counter", false],
  ["a react page", "islands-react-hosts", "#holder #vue-counter", true],
] as const)
  browserDescribe(`an island of another library inside a failing island on ${runtime}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(fixture, `island-failure-nested-${fixture}`, async (root) => {
        if (fixture !== "islands-react-hosts") return
        await mkdir(join(root, "node_modules/@acme"), { recursive: true })
        await symlink(join(root, "packages/solid-kit"), join(root, "node_modules/@acme/solid-kit"))
        await symlink(join(root, "packages/multi-kit"), join(root, "node_modules/@acme/multi-kit"))
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: fixture, origin: () => server!.origin, output: () => server?.output() ?? "" }

    browserTest("goes back with the failed island's nodes and stays live", target, async (page) => {
      await recordWindowErrors(page)
      if (fullPage) await page.goto("/nested")
      else await page.gotoScriptFree("/nested")
      await countsIn(page, inner)
      await page.waitFor(
        () =>
          page
            .evaluate<number>(`(document.getElementById("break")?.click(), 0)`)
            .then(() => failedLines(page, "preact/Holder").length),
        (count) => count > 0,
        "the holder island to fail",
      )
      await failsOnce(page, "preact/Holder", "Holder broke")
      await page.evaluate(`new Promise((resolve) => setTimeout(resolve, 100))`)
      expect(await page.evaluate<boolean>(`document.getElementById("break") !== null`)).toBe(true)
      await countsIn(page, inner)
      expect(await heading(page)).toBe("Nested")
      if (fullPage)
        expect((await islandErrors(page)).map((record) => [record.island, record.cause])).toEqual([
          ["preact/Holder", "Holder broke"],
        ])
    })
  })
