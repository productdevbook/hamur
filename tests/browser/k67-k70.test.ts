import { beforeAll, expect } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import {
  browserDescribe,
  browserTest,
  doorId,
  eachPreview,
  islandChunkURL,
  previewChanged,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const hydrationWarnings = (page: Page) => page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))
const flags = (page: Page) =>
  page.evaluate<boolean[]>("[globalThis.__lazyCounterLoaded === true, globalThis.__lazyNeverLoaded === true]")
const text = (page: Page, id: string) =>
  page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)
const assets = (url: string) => /\.(?:m?js|css)(?:[?#]|$)/.test(url)

/** Clicks the island's button until its count leaves 0, which only a hydrated island does. */
const clickUntilCounted = (page: Page, id: string, label: string) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
      ),
    (value) => value !== null && value !== `${label} 0`,
    `the #${id} island to count`,
    15_000,
  )

browserDescribe("K67 – K70 · streaming, deferred data, lazy hydration and islands", () => {
  eachPreview((library, target) => {
    browserTest(
      `K67 · ${library} · /stream · the child replaces the fallback and the page hydrates with no warning`,
      target,
      async (page) => {
        await page.goto("/stream")
        const shown = await page.waitForLines(["K67 stream", "K67 child ready"], ["K67 pending"], 15_000)
        expect(shown.split("\n"), `${library} /stream: lines of the app root`).toContain("K67 child ready")
        expect(hydrationWarnings(page), `${library} /stream: hydration warnings in the console`).toEqual([])
        expect(page.problems(), `${library} /stream: console problems`).toEqual([])
      },
    )

    browserTest(
      `K68 · ${library} · /deferred · on a document load the page ends with K68 slow: 2 and no fallback`,
      target,
      async (page) => {
        await page.goto("/deferred")
        const shown = await page.waitForLines(["K68 fast: 1", "K68 slow: 2"], ["K68 waiting"], 15_000)
        expect(shown.split("\n"), `${library} /deferred: lines of the app root`).toContain("K68 slow: 2")
        expect(hydrationWarnings(page), `${library} /deferred: hydration warnings in the console`).toEqual([])
        expect(page.problems(), `${library} /deferred: console problems`).toEqual([])
      },
    )

    browserTest(
      `K68 · ${library} · /k68-nav → /deferred · K68 waiting shows, then K68 slow: 2, with one request for each of the page's two reads and no other but its scripts and styles`,
      target,
      async (page) => {
        await page.goto("/k68-nav")
        await page.evaluate(`(() => {
        const order = [];
        window.__k68Order = order;
        const look = () => {
          const shown = document.body.innerText;
          if (shown.includes("K68 waiting") && !order.includes("waiting")) order.push("waiting");
          if (shown.includes("K68 slow: 2") && !order.includes("slow")) order.push("slow");
        };
        new MutationObserver(look).observe(document.body, { subtree: true, childList: true, characterData: true });
      })()`)
        const before = page.requests.length
        await page.click("K68 go deferred")
        const order = await page.waitFor(
          () => page.evaluate<string[]>("window.__k68Order"),
          (seen) => seen.includes("slow"),
          `${library} /deferred: K68 slow: 2 after the client navigation`,
          8000,
        )
        expect(
          order,
          `${library} /k68-nav → /deferred: the order in which "K68 waiting" and "K68 slow: 2" showed`,
        ).toEqual(["waiting", "slow"])
        expect(page.documents, `${library} /k68-nav → /deferred: document requests`).toHaveLength(1)
        expect(
          page.requests
            .slice(before)
            .filter((url) => !assets(url))
            .map((url) => new URL(url).pathname)
            .sort(),
          `${library} /k68-nav → /deferred: requests after the click that are not a script or a style`,
        ).toEqual(["loadDeferred", "loadDeferredSlow"].map((name) => `/_hamur/fn/${doorId(name)}`).sort())
        expect(page.problems(), `${library} /k68-nav → /deferred: console problems`).toEqual([])
      },
    )

    if (library !== "html")
      browserTest(
        `K69 · ${library} · /k69-lazy · no chunk of the visible counter is requested before it scrolls into view`,
        target,
        async (page) => {
          await page.goto("/k69-lazy")
          await page.waitForLines(["K69 lazy", "lazy-count: 2", "hydrated-calls: 0"])
          await Bun.sleep(600)
          expect((await flags(page))[0], `${library} /k69-lazy before scrolling: the counter's module ran`).toBe(false)
          expect(await page.text(), `${library} /k69-lazy before scrolling: the line "hydrated-calls: 0"`).toContain(
            "hydrated-calls: 0",
          )
        },
      )

    if (library !== "html")
      browserTest(
        `K69 · ${library} · /k69-lazy · after scrolling the counter's chunk loads, onHydrated runs once and a click increments it, with no hydration warning`,
        target,
        async (page) => {
          await page.goto("/k69-lazy")
          await page.waitForLines(["lazy-count: 2", "hydrated-calls: 0"])
          await page.evaluate(
            `[...document.querySelectorAll("button")].find((node) => node.textContent.trim() === "lazy-count: 2").scrollIntoView({ block: "center" })`,
          )
          await page.waitForLines(["hydrated-calls: 1"])
          expect((await flags(page))[0], `${library} /k69-lazy after scrolling: the counter's module ran`).toBe(true)
          await page.click("lazy-count: 2")
          const shown = await page.waitForLines(["lazy-count: 3", "hydrated-calls: 1"])
          await page.settle()
          expect(shown.split("\n"), `${library} /k69-lazy after a click: lines of the app root`).not.toContain(
            "hydrated-calls: 2",
          )
          expect(hydrationWarnings(page), `${library} /k69-lazy: hydration warnings in the console`).toEqual([])
          expect(page.problems(), `${library} /k69-lazy: console problems`).toEqual([])
        },
      )

    if (library !== "html")
      browserTest(
        `K69 · ${library} · /k69-lazy · the never component's chunk is never requested, not even after the visible counter hydrated`,
        target,
        async (page) => {
          await page.goto("/k69-lazy")
          await page.evaluate(
            `[...document.querySelectorAll("button")].find((node) => node.textContent.trim() === "lazy-count: 2").scrollIntoView({ block: "center" })`,
          )
          await page.waitForLines(["hydrated-calls: 1"])
          await Bun.sleep(600)
          expect((await flags(page))[1], `${library} /k69-lazy: the never component's module ran`).toBe(false)
          expect(await page.text(), `${library} /k69-lazy: the never component's server markup stays`).toContain(
            "never-hydrated",
          )
        },
      )

    browserTest(
      `K70 · ${library} · /islands · the page ships no app entry, the only island mounts over its fallback and the counter works after scrolling`,
      target,
      async (page) => {
        await page.gotoScriptFree("/islands")
        await page.waitFor(
          () => text(page, "k70-only"),
          (value) => value !== null,
          `${library} /islands: #k70-only, mounted over the fallback`,
          15_000,
        )
        expect(
          await text(page, "k70-only-fallback"),
          `${library} /islands: #k70-only-fallback after the only island mounted`,
        ).toBeNull()
        await page.evaluate(`document.getElementById("k70-counter").scrollIntoView({ block: "center" })`)
        const counted = await clickUntilCounted(page, "k70-counter", "K70 counter")
        expect(counted, `${library} /islands after scrolling and a click: #k70-counter`).toMatch(/^K70 counter [1-9]/)
        expect(hydrationWarnings(page), `${library} /islands: hydration warnings in the console`).toEqual([])
        expect(page.problems(), `${library} /islands: console problems`).toEqual([])
      },
    )

    browserTest(
      `K70 · ${library} · /server-island · the fallback gives way to the user's name with one /_hamur/islands/User request and no hydration warning`,
      target,
      async (page) => {
        await page.goto("/server-island")
        const shown = await page.waitFor(
          () => text(page, "k70-user"),
          (value) => value === "K70 user: Ada",
          `${library} /server-island: #k70-user to read "K70 user: Ada"`,
          15_000,
        )
        expect(shown, `${library} /server-island: #k70-user`).toBe("K70 user: Ada")
        expect(
          await text(page, "k70-user-fallback"),
          `${library} /server-island: #k70-user-fallback after the swap`,
        ).toBeNull()
        const requests = page.requests.filter((url) => new URL(url).pathname === "/_hamur/islands/User")
        expect(requests, `${library} /server-island: requests to /_hamur/islands/User`).toHaveLength(1)
        expect(hydrationWarnings(page), `${library} /server-island: hydration warnings in the console`).toEqual([])
        expect(page.problems(), `${library} /server-island: console problems`).toEqual([])
      },
    )
  })
})

const TALLY = `import { Component, afterNextRender, input, signal } from "@angular/core"

@Component({
  template: \`<button type="button" (click)="count.set(count() + 1)">K70 {{ name() }} clicks {{ count() }}</button>\`,
})
export default class Tally {
  readonly name = input.required<string>()
  readonly count = signal(0)

  constructor() {
    afterNextRender(() => {
      const holder = globalThis as { __k70Order?: string[] }
      ;(holder.__k70Order ??= []).push(this.name())
    })
  }
}
`

const ORDER = `import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import Tally from "../islands/Tally.ts"

export const meta = { hydrate: "islands" }

@Component({
  imports: [Island],
  template: \`<article>
    <h1>K70 order</h1>
    <hamur-island [component]="tally" [props]="{ name: 'one' }" on="interaction" />
    <hamur-island [component]="tally" [props]="{ name: 'two' }" on="interaction" />
  </article>\`,
})
export default class K70Order {
  readonly tally = Tally
}
`

browserDescribe("conformance-angular · islands", () => {
  let server: Awaited<ReturnType<typeof previewChanged>> | undefined
  const target = { label: "angular-islands", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => {
    server = await previewChanged("angular", "islands", async (root) => {
      await writeFile(join(root, "app/islands/Tally.ts"), TALLY)
      await writeFile(join(root, "app/pages/k70-order.ts"), ORDER)
    })
  }, SERVER_TIMEOUT)

  browserTest(
    "two islands clicked before they hydrated, in reverse page order, hydrate in that order and each replays its click once",
    target,
    async (page) => {
      await page.gotoScriptFree("/k70-order")
      // The interaction directive listens once its chunk is in; importing it here waits for the same module.
      await page.evaluate(
        `import(${JSON.stringify(islandChunkURL(server!, "island-directives/interaction"))}).then(() => new Promise((resolve) => setTimeout(resolve, 100)))`,
      )
      expect(await page.evaluate("globalThis.__k70Order ?? []"), "/k70-order: islands hydrated before a click").toEqual(
        [],
      )
      const read = () =>
        page.evaluate<{ order: string[]; texts: string[] }>(
          `({ order: globalThis.__k70Order ?? [], texts: [...document.querySelectorAll("hamur-island button")].map((button) => button.textContent.trim()) })`,
        )
      await page.click("K70 two clicks 0")
      const second = await page.waitFor(
        read,
        (state) => state.order.length === 1 && state.texts.includes("K70 two clicks 1"),
        "/k70-order: the second island hydrated with its click",
        15_000,
      )
      expect(second, "/k70-order after the click on the second island").toEqual({
        order: ["two"],
        texts: ["K70 one clicks 0", "K70 two clicks 1"],
      })
      await page.click("K70 one clicks 0")
      await page.waitFor(
        read,
        (state) => state.order.length === 2 && state.texts.includes("K70 one clicks 1"),
        "/k70-order: the first island hydrated with its click",
        15_000,
      )
      await Bun.sleep(300)
      expect(await read(), "/k70-order after both clicks").toEqual({
        order: ["two", "one"],
        texts: ["K70 one clicks 1", "K70 two clicks 1"],
      })
      const redefined = page.console.filter((entry) => entry.text.includes("Cannot redefine property: preventDefault"))
      expect(redefined, "/k70-order: Cannot redefine property: preventDefault in the console").toEqual([])
      expect(
        page.console.filter((entry) => /NG0?5\d\d/.test(entry.text)),
        "/k70-order: NG05xx",
      ).toEqual([])
      expect(page.problems(), "/k70-order: console problems").toEqual([])
    },
  )
})
