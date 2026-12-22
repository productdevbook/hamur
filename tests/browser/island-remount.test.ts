import { afterAll, beforeAll, expect } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import {
  browserDescribe,
  browserTest,
  devFixture,
  editFileAtomically,
  SERVER_TIMEOUT,
  TEST_TIMEOUT,
  type Page,
} from "./runner.ts"

const ISLANDS = {
  vue: ["app/islands/vue/Counter.vue", "Vue 1", "Vue 11"],
  svelte: ["app/islands/svelte/Counter.svelte", "Svelte 2", "Svelte 2"],
  solid: ["app/islands/solid/Counter.tsx", "Solid 3", "Solid 3"],
  angular: ["app/islands/angular/Counter.ts", "Angular 4", "Angular 4"],
  preact: ["app/islands/preact/Counter.tsx", "Preact 5", "Preact 5"],
  html: ["app/islands/html/Counter.ts", "Html 6", "Html 6"],
} as const
type Library = keyof typeof ISLANDS
const LIBRARIES = Object.keys(ISLANDS) as Library[]

browserDescribe("islands of other libraries on a React page · dev", () => {
  let server: Awaited<ReturnType<typeof devFixture>> | undefined
  beforeAll(async () => {
    server = await devFixture("islands-react-hosts", "island-remount", async (root) => {
      await mkdir(join(root, "node_modules/@acme"), { recursive: true })
      await symlink(join(root, "packages/solid-kit"), join(root, "node_modules/@acme/solid-kit"))
      await symlink(join(root, "packages/multi-kit"), join(root, "node_modules/@acme/multi-kit"))
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "island-remount", origin: () => server!.origin, output: () => server?.output() ?? "" }

  const text = (page: Page, id: string) =>
    page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)
  const click = (page: Page, id: string) => page.evaluate(`void document.getElementById(${JSON.stringify(id)}).click()`)

  const shows = (page: Page, id: string, value: string) =>
    page.waitFor(
      () => text(page, id),
      (current) => current === value,
      `${id} to show ${value}`,
    )

  /** Clicks the button until its text leaves `start`, which only a live island does. */
  const counts = (page: Page, id: string, start: string) =>
    page.waitFor(
      async () => {
        await click(page, id)
        return text(page, id)
      },
      (value) => value !== null && value !== start,
      `${id} to count from ${start}`,
    )

  const edited = (page: Page, library: Library, value: string) =>
    page.waitFor(
      () =>
        page.evaluate<string | null>(
          `document.getElementById("${library}-counter")?.getAttribute("data-edit") ?? null`,
        ),
      (current) => current === value,
      `the ${library} island with data-edit="${value}"`,
    )

  /** Gives the island's button `data-edit="<value>"`, in place of the one an earlier edit gave it. */
  const mark = (library: Library, value: string) =>
    editFileAtomically(server!.root, ISLANDS[library][0], (source) =>
      source.replace(
        new RegExp(`id="${library}-counter"(?: data-edit="[^"]*")?`),
        `id="${library}-counter" data-edit="${value}"`,
      ),
    )

  async function openCounted(page: Page): Promise<void> {
    await page.goto("/")
    for (const library of LIBRARIES) await counts(page, `${library}-counter`, ISLANDS[library][1])
    await shows(page, "react-host", "React 1")
    await click(page, "react-host")
    await shows(page, "react-host", "React 11")
  }

  browserTest(
    "each island hydrates with no console error, and the Solid island's module holds no Fast Refresh code",
    target,
    async (page) => {
      await openCounted(page)
      expect(page.problems()).toEqual([])
      const bundles = await Promise.all([...new Set(page.clientScripts)].map(async (url) => (await fetch(url)).text()))
      const id = /"[^"\n]*app\/islands\/solid\/Counter\.tsx": \[/
      const rest = bundles.map((code) => code.split(id)[1]).find((code) => code !== undefined)!
      const end = rest.search(/\n\s*"(?:[^"\n]+\/)+[^"\n]+": [[(]/)
      const module = end < 0 ? rest : rest.slice(0, end)
      expect(module).toContain("solid-counter")
      expect(module).not.toContain("$RefreshReg$")
    },
    SERVER_TIMEOUT + TEST_TIMEOUT,
  )

  for (const library of LIBRARIES)
    browserTest(
      `an edit of the ${library} island mounts it again with its props and keeps the page's state`,
      target,
      async (page) => {
        await openCounted(page)
        const others = LIBRARIES.filter((other) => other !== library)
        const before = await Promise.all(others.map((other) => text(page, `${other}-counter`)))
        await mark(library, "once")
        await edited(page, library, "once")
        const id = `${library}-counter`
        const start = ISLANDS[library][2]
        await shows(page, id, start)
        expect(await text(page, "react-host")).toBe("React 11")
        expect(await Promise.all(others.map((other) => text(page, `${other}-counter`)))).toEqual(before)
        expect(await page.evaluate<number>(`document.querySelectorAll("#${id}").length`)).toBe(1)
        await counts(page, id, start)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

  browserTest(
    "an edit of a file only the Solid island imports mounts that island again, and an edit of the page none",
    target,
    async (page) => {
      await openCounted(page)
      const vue = await text(page, "vue-counter")
      await editFileAtomically(server!.root, "app/islands/solid/_format.ts", (source) =>
        source.replace("`${label} ${count}`", "`${label}: ${count}`"),
      )
      await shows(page, "solid-counter", "Solid: 3")
      expect(await text(page, "vue-counter")).toBe(vue)
      const solid = await counts(page, "solid-counter", "Solid: 3")
      await editFileAtomically(server!.root, "app/pages/index.tsx", (source) =>
        source.replace("<h1>Hosts</h1>", "<h1>Hosts edited</h1>"),
      )
      await page.waitForText("Hosts edited")
      expect(await text(page, "solid-counter")).toBe(solid)
      expect(await text(page, "vue-counter")).toBe(vue)
      expect(await text(page, "react-host")).toBe("React 11")
      expect(page.documents).toHaveLength(1)
      await editFileAtomically(server!.root, "app/islands/solid/_format.ts", (source) =>
        source.replace("`${label}: ${count}`", "`${label} ${count}`"),
      )
      await shows(page, "solid-counter", "Solid 3")
    },
  )

  browserTest("two edits in quick succession leave one island, with the last", target, async (page) => {
    await openCounted(page)
    await mark("vue", "first")
    await mark("vue", "last")
    await edited(page, "vue", "last")
    await Bun.sleep(500)
    expect(await page.evaluate<number>(`document.querySelectorAll("#vue-counter").length`)).toBe(1)
    await edited(page, "vue", "last")
    await counts(page, "vue-counter", (await text(page, "vue-counter"))!)
    expect(await text(page, "react-host")).toBe("React 11")
    expect(page.documents).toHaveLength(1)
  })

  browserTest(
    "an edit with a syntax error leaves the island as it was, and the good one after it mounts it again",
    target,
    async (page) => {
      await openCounted(page)
      const shown = await text(page, "solid-counter")
      const printed = server!.output().length
      await editFileAtomically(server!.root, ISLANDS.solid[0], (source) => `${source}\nconst broken = ;\n`)
      await page.waitFor(
        async () => server!.output().slice(printed),
        (output) => /error/i.test(output),
        "the error of the broken island",
      )
      expect(await text(page, "solid-counter")).toBe(shown)
      await editFileAtomically(server!.root, ISLANDS.solid[0], (source) =>
        source
          .replace("\nconst broken = ;\n", "")
          .replace(/id="solid-counter"(?: data-edit="[^"]*")?/, `id="solid-counter" data-edit="fixed"`),
      )
      await edited(page, "solid", "fixed")
      await counts(page, "solid-counter", "Solid 3")
      expect(await text(page, "react-host")).toBe("React 11")
      expect(await page.evaluate<number>(`document.querySelectorAll("#solid-counter").length`)).toBe(1)
      expect(page.documents).toHaveLength(1)
    },
  )
})
