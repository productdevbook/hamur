import { afterAll, beforeAll, describe, expect } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { linkFixtureDeps } from "../utils/vite-compat.ts"
import { browserDescribe, browserTest, devFixture, editFileAtomically, SERVER_TIMEOUT, type Page } from "./runner.ts"

const PAGE = "app/pages/counter.vue"
const HOT_MS = 5_000
const RED = "rgb(255, 0, 0)"
const BLUE = "rgb(0, 0, 255)"
const GREEN = "rgb(0, 128, 0)"

const SCRIPT = readFileSync(join(import.meta.dir, "../fixtures/css-vue", PAGE), "utf8").split("<template>")[0]!

const block = (open: string, ...rules: string[]) => [open, ...rules, "</style>"].join("\n")

/** The counter page of the fixture with `heading` as its `<h1>`, `styles` as its blocks, and a `#box` paragraph whose `:class` is `box`, if given. */
function counter(heading: string, styles: string[], box?: string): string {
  return [
    SCRIPT + "<template>",
    "  <main>",
    "    <h1>" + heading + "</h1>",
    '    <button type="button" @click="count++">Count {{ count }}</button>',
    '    <p class="mark">Mark</p>',
    ...(box ? ['    <p id="box" :class="' + box + '">Box</p>'] : []),
    "    {{ track() }}",
    "  </main>",
    "</template>",
    ...styles.flatMap((text) => ["", text]),
    "",
  ].join("\n")
}

const property = (page: Page, selector: string, name = "color") =>
  page.evaluate<string>(
    "getComputedStyle(document.querySelector(" +
      JSON.stringify(selector) +
      ")).getPropertyValue(" +
      JSON.stringify(name) +
      ")",
  )
const renders = (page: Page) => page.evaluate<number>("window.__renders")
const scopeOf = (page: Page, selector: string) =>
  page.evaluate<string | undefined>(
    "[...document.querySelector(" +
      JSON.stringify(selector) +
      ").attributes].map((a) => a.name).find((name) => name.startsWith('data-v-'))",
  )
const className = (page: Page, selector: string) =>
  page.evaluate<string>("document.querySelector(" + JSON.stringify(selector) + ").className")
/** Every style rule of the page whose selector names `.mark`, inside groups too, with its `color` as the browser computes it. */
const markRules = (page: Page) =>
  page.evaluate<Array<{ selector: string; color: string }>>(
    [
      "(() => {",
      '  const swatch = document.createElement("i");',
      "  document.body.append(swatch);",
      '  const colour = (value) => { swatch.style.color = ""; swatch.style.color = value; return getComputedStyle(swatch).color; };',
      '  const walk = (list) => [...list].flatMap((rule) => [...(rule.selectorText?.includes(".mark") ? [{ selector: rule.selectorText, color: colour(rule.style.color) }] : []), ...(rule.cssRules ? walk(rule.cssRules) : [])]);',
      "  const found = [...document.styleSheets, ...document.adoptedStyleSheets].flatMap((sheet) => { try { return walk(sheet.cssRules); } catch { return []; } });",
      "  swatch.remove();",
      "  return found;",
      "})()",
    ].join("\n"),
  )

browserDescribe("a .vue's own <style> blocks under hamur dev", () => {
  describe("css-vue · dev", () => {
    let server: Awaited<ReturnType<typeof devFixture>> | undefined
    beforeAll(
      async () => void (server = await devFixture("css-vue", "c1503", (root) => linkFixtureDeps(root, "css-vue"))),
      SERVER_TIMEOUT,
    )
    afterAll(() => server?.stop())
    const target = { label: "vue-c1503", origin: () => server!.origin, output: () => server?.output() ?? "" }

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

    browserTest(
      "a plain <style>: a rule edit changes the computed colour, keeps Count 3 and renders nothing",
      target,
      async (page) => {
        const output = await start(page, "Plain", counter("Plain", [block("<style>", ".mark { color: red; }")]))
        await until(page, () => property(page, ".mark"), RED, "the red .mark")
        const before = await renders(page)

        await edit((source) => source.replace(".mark { color: red; }", ".mark { color: blue; }"))
        await until(page, () => property(page, ".mark"), BLUE, "the blue .mark")
        await expectKept(page, output)
        expect(await renders(page)).toBe(before)
      },
    )

    for (const [heading, open, rule, edited] of [
      ["Scoped", "<style scoped>", ".mark { color: red; }", ".mark { color: blue; }"],
      ["Sass", '<style lang="scss" scoped>', "$c: red;\n.mark { color: $c; }", "$c: blue;\n.mark { color: $c; }"],
    ] as const) {
      browserTest(
        open +
          ": a rule edit changes the computed colour, keeps Count 3 and the element's data-v-<id>, and the served selector carries it",
        target,
        async (page) => {
          const output = await start(page, heading, counter(heading, [block(open, rule)]))
          await until(page, () => property(page, ".mark"), RED, "the red .mark")
          const scope = await scopeOf(page, ".mark")
          expect(scope).toMatch(/^data-v-\w+$/)
          const before = await renders(page)

          await edit((source) => source.replace(rule, edited))
          await until(page, () => property(page, ".mark"), BLUE, "the blue .mark")
          expect(await scopeOf(page, ".mark")).toBe(scope)
          const served = (await markRules(page)).filter(({ color }) => color === BLUE)
          expect(served.length).toBeGreaterThan(0)
          for (const { selector } of served) expect(selector).toContain(".mark[" + scope + "]")
          await expectKept(page, output)
          expect(await renders(page)).toBe(before)
        },
      )
    }

    browserTest(
      "<style module>: a rule edit keeps the class name; a class added to the block and the template in one save applies with Count 3 kept",
      target,
      async (page) => {
        const output = await start(
          page,
          "Module",
          counter("Module", [block("<style module>", ".box { color: red; }")], "$style.box"),
        )
        await until(page, () => property(page, "#box"), RED, "the red #box")
        const name = await className(page, "#box")
        expect(name).toMatch(/^_box_\w+$/)
        const before = await renders(page)

        await edit((source) => source.replace(".box { color: red; }", ".box { color: blue; }"))
        await until(page, () => property(page, "#box"), BLUE, "the blue #box")
        expect(await className(page, "#box")).toBe(name)
        expect(await renders(page)).toBe(before)

        await edit((source) =>
          source
            .replace(".box { color: blue; }", ".box { color: blue; }\n.other { background-color: green; }")
            .replace(':class="$style.box"', ':class="[$style.box, $style.other]"'),
        )
        await until(page, () => property(page, "#box", "background-color"), GREEN, "the green background of #box")
        expect((await className(page, "#box")).split(" ")).toEqual([name, expect.stringMatching(/^_other_\w+$/)])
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
        () => page.evaluate<boolean>("window.__hamurMarker === undefined && window.__renders >= 1"),
        Boolean,
        "the client of the loaded page",
        HOT_MS,
      )
    }

    browserTest(
      "a <style> added to a .vue that had none loads the document once and applies; turned scoped, the component renders once with data-v-<id>; removed, the document loads once and the colour is inherited",
      target,
      async (page) => {
        const output = await start(page, "Bare", counter("Bare", []))
        const inherited = await property(page, "main")
        expect(await property(page, ".mark")).toBe(inherited)
        expect(inherited).not.toBe(RED)
        const plain = block("<style>", ".mark { color: red; }")
        const scoped = plain.replace("<style>", "<style scoped>")

        await editAndLoad(page, (source) => source + "\n" + plain + "\n")
        await until(page, () => property(page, ".mark"), RED, "the red .mark of the added block")
        await expectKept(page, output, "Count 0", 2)
        await countTo3(page)
        const before = await renders(page)

        await edit((source) => source.replace(plain, scoped))
        await page.waitFor(
          () => scopeOf(page, ".mark"),
          (scope) => /^data-v-\w+$/.test(scope ?? ""),
          "data-v-<id> on .mark",
          HOT_MS,
        )
        await until(page, () => property(page, ".mark"), RED, "the red .mark of the scoped block")
        expect(await renders(page)).toBe(before + 1)
        await expectKept(page, output, "Count 0", 2)
        await countTo3(page)

        await editAndLoad(page, (source) => source.replace("\n" + scoped + "\n", ""))
        await until(page, () => property(page, ".mark"), inherited, "the inherited colour of .mark")
        await expectKept(page, output, "Count 0", 3)
      },
    )
  })
})
