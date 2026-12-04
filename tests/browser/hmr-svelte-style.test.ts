import { afterAll, beforeAll, describe, expect } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { linkFixtureDeps } from "../utils/vite-compat.ts"
import { browserDescribe, browserTest, devFixture, editFileAtomically, SERVER_TIMEOUT, type Page } from "./runner.ts"

const PAGE = "app/pages/counter.svelte"
const HOT_MS = 5_000
const RED = "rgb(255, 0, 0)"
const BLUE = "rgb(0, 0, 255)"
const GREEN = "rgb(0, 128, 0)"

const FIXTURE = readFileSync(join(import.meta.dir, "../fixtures/css-svelte", PAGE), "utf8")
const SCRIPT_AND_MARKUP = FIXTURE.slice(0, FIXTURE.indexOf("<style"))
const SCSS = FIXTURE.slice(FIXTURE.indexOf("<style"))

/** The counter page of the fixture with `heading` as its `<h1>` and `style` as its one `<style>` block, if given. */
const counter = (heading: string, style = ""): string =>
  SCRIPT_AND_MARKUP.replace("<h1>Counter</h1>", "<h1>" + heading + "</h1>") + style

const property = (page: Page, selector: string, name = "color") =>
  page.evaluate<string>(
    "getComputedStyle(document.querySelector(" +
      JSON.stringify(selector) +
      ")).getPropertyValue(" +
      JSON.stringify(name) +
      ")",
  )
const className = (page: Page, selector: string) =>
  page.evaluate<string>("document.querySelector(" + JSON.stringify(selector) + ").className")

browserDescribe("a .svelte's own <style> block under hamur dev", () => {
  describe("css-svelte · dev", () => {
    let server: Awaited<ReturnType<typeof devFixture>> | undefined
    beforeAll(
      async () =>
        void (server = await devFixture("css-svelte", "c1504", (root) => linkFixtureDeps(root, "css-svelte"))),
      SERVER_TIMEOUT,
    )
    afterAll(() => server?.stop())
    const target = { label: "svelte-c1504", origin: () => server!.origin, output: () => server?.output() ?? "" }

    const edit = (change: (source: string) => string) => editFileAtomically(server!.root, PAGE, change)
    const until = (page: Page, read: () => Promise<string | undefined>, value: string, what: string) =>
      page.waitFor(read, (seen) => seen === value, what, HOT_MS)

    async function countTo3(page: Page, from = 0): Promise<void> {
      for (let n = from; n < 3; n++) {
        await page.click("Count " + n)
        await page.waitForText("Count " + (n + 1))
      }
    }

    /** Writes `source` as the counter page, opens it once the server renders it, and counts to 3; returns where the server output stood. */
    async function start(page: Page, heading: string, source: string): Promise<number> {
      if ((await Bun.file(join(server!.root, PAGE)).text()) !== source) await edit(() => source)
      await page.waitFor(
        async () => (await fetch(new URL("/counter", server!.origin), { headers: { accept: "text/html" } })).text(),
        (html) => html.includes(">" + heading + "</h1>"),
        "the server HTML of " + heading,
        30_000,
      )
      await page.goto("/counter")
      await countTo3(page)
      return server!.output().length
    }

    async function expectKept(page: Page, output: number, count = "Count 3", documents = 1): Promise<void> {
      expect((await page.text()).split("\n")).toContain(count)
      expect(page.documents).toHaveLength(documents)
      expect(server!.output().slice(output)).not.toContain("restarting")
      expect(page.problems()).toEqual([])
    }

    function measure(
      name: string,
      page: Page,
      output: number,
      startedAt: number,
      extra: Record<string, unknown> = {},
    ): void {
      const hot = page.console
        .filter((entry) => /hot/i.test(entry.text) && !entry.text.startsWith("[Bun]"))
        .map((entry) => entry.text)
      const out = server!.output().slice(output).trim().replace(/\s+/g, " ").slice(0, 300)
      console.log(
        "" +
          name +
          ": " +
          JSON.stringify({
            ms: Math.round(performance.now() - startedAt),
            documents: page.documents.length,
            hot,
            out,
            ...extra,
          }),
      )
    }

    /** Each change of the Count line for `ms` from now, with the milliseconds it was first seen at. */
    async function sampleCounts(page: Page, ms = 1_000): Promise<string[]> {
      const startedAt = performance.now()
      const seen: string[] = []
      let last: string | undefined
      while (performance.now() - startedAt < ms) {
        const line = (await page.text()).split("\n").find((text) => text.startsWith("Count ")) ?? "none"
        if (line !== last) seen.push(line + "@" + Math.round(performance.now() - startedAt))
        last = line
        await Bun.sleep(5)
      }
      return seen
    }

    /** Edits the page, waits for `.mark`'s or `.glob`'s colour, keeps the counter at 3 and logs what the page did. */
    async function changes(
      page: Page,
      name: string,
      selector: string,
      from: string,
      change: (source: string) => string,
      to: string,
      style = SCSS,
    ): Promise<void> {
      const output = await start(page, name, counter(name, style))
      await until(page, () => property(page, selector), from, "the " + from + " " + selector)
      const scope = await className(page, ".mark")

      const startedAt = performance.now()
      const counts = sampleCounts(page)
      await edit(change)
      await until(page, () => property(page, selector), to, "the " + to + " " + selector)
      measure(name, page, output, startedAt, {
        classBefore: scope,
        classAfter: await className(page, ".mark"),
        counts: await counts,
      })
      await expectKept(page, output)
    }

    browserTest("a scoped rule edit changes the computed colour and keeps Count 3", target, (page) =>
      changes(page, "Scoped", ".mark", RED, (source) => source.replace("color: $c;", "color: green;"), GREEN),
    )

    browserTest("a :global() rule edit changes the computed colour and keeps Count 3", target, (page) =>
      changes(
        page,
        "Global",
        ".glob",
        RED,
        (source) => source.replace(/(:global\(\.glob\)\s*\{\s*color: )red/, "$1blue"),
        BLUE,
      ),
    )

    browserTest(
      'the <style lang="scss"> block\'s own text: a variable edit changes the computed colour and keeps Count 3',
      target,
      (page) => changes(page, "Scss", ".mark", RED, (source) => source.replace("$c: red;", "$c: blue;"), BLUE),
    )

    browserTest("a plain <style> rule edit changes the computed colour and keeps Count 3", target, (page) =>
      changes(
        page,
        "Plain",
        ".mark",
        RED,
        (source) => source.replace(".mark { color: red; }", ".mark { color: green; }"),
        GREEN,
        "<style>\n  .mark { color: red; }\n</style>\n",
      ),
    )

    browserTest(
      "a script-only edit of the styled component runs the new script and keeps Count 3",
      target,
      async (page) => {
        const output = await start(page, "Script", counter("Script", SCSS))
        const startedAt = performance.now()
        const counts = sampleCounts(page)
        await edit((source) =>
          source.replace(
            "let count = $state(0)",
            'let count = $state(0)\n  $effect(() => { document.body.dataset.edited = "1" })',
          ),
        )
        await page.waitFor(
          () => page.evaluate<string | null>("document.body.dataset.edited ?? null"),
          (value) => value === "1",
          "the effect of the edited script",
          HOT_MS,
        )
        measure("Script", page, output, startedAt, { counts: await counts })
        await expectKept(page, output)
      },
    )

    /** Runs `change` and waits for the one document load it causes and for the new page's client. */
    async function editAndLoad(page: Page, change: (source: string) => string): Promise<void> {
      const documents = page.documents.length
      await page.evaluate("window.__hamurMarker = 1")
      await edit(change)
      await page.waitFor(
        async () => page.documents.length,
        (count) => count > documents,
        "a document load",
        HOT_MS,
      )
      await page.waitFor(
        () => page.evaluate<boolean>("window.__hamurMarker === undefined"),
        Boolean,
        "the loaded page",
        HOT_MS,
      )
      await page.settle()
      await page.waitForText("Count 0", HOT_MS)
    }

    browserTest(
      "a <style> added to a .svelte that had none loads the document once and applies; removed, the document loads once and the colour is inherited",
      target,
      async (page) => {
        const output = await start(page, "Bare", counter("Bare"))
        const inherited = await property(page, ".mark")
        expect(inherited).not.toBe(RED)
        const style = "<style>\n  .mark { color: red; }\n</style>\n"

        let startedAt = performance.now()
        await editAndLoad(page, (source) => source + "\n" + style)
        await until(page, () => property(page, ".mark"), RED, "the red .mark of the added block")
        measure("Added", page, output, startedAt)
        await expectKept(page, output, "Count 0", 2)
        await countTo3(page)

        startedAt = performance.now()
        await editAndLoad(page, (source) => source.replace("\n" + style, ""))
        await until(page, () => property(page, ".mark"), inherited, "the inherited colour of .mark")
        measure("Removed", page, output, startedAt)
        await expectKept(page, output, "Count 0", 3)
      },
    )
  })
})
