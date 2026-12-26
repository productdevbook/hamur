import { afterAll, beforeAll, expect } from "bun:test"
import { mkdir, rm, symlink } from "node:fs/promises"
import { join } from "node:path"
import { angularWorkspace, workspaceOf } from "../utils/angular-workspace.ts"
import {
  browserDescribe,
  browserTest,
  chunkGraphURL,
  editFile,
  islandChunkURL,
  previewFixture,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

for (const library of ["react", "preact", "vue", "svelte", "solid", "html"])
  browserDescribe(`island directives · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(`islands-${library}`, `islands-${library}`)
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: `islands-${library}`, origin: () => server!.origin, output: () => server?.output() ?? "" }

    const chunkURL = (name: string) => islandChunkURL(server!, `islands/${name}`)
    const requested = (page: Page, url: string) => page.requests.includes(url)
    const waitRequested = (page: Page, url: string) =>
      page.waitFor(async () => requested(page, url), Boolean, `a request of ${url}`)
    const hydrationWarnings = (page: Page) => page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))

    /** Clicks the island's button until its count leaves 0, which only a hydrated island does. */
    const waitHydrated = (page: Page, id: string) =>
      page.waitFor(
        () =>
          page.evaluate<string | null>(
            `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
          ),
        (text) => text !== null && !text.endsWith(" 0"),
        `the ${id} island to hydrate`,
      )

    browserTest("a load island hydrates and an only island mounts over its fallback at once", target, async (page) => {
      await page.gotoScriptFree("/directives")
      await waitHydrated(page, "eager")
      if (library === "react") {
        const ids = await page.evaluate<string[]>(`(() => {
          const {renderId, clickId} = document.getElementById("eager").dataset
          return [renderId, clickId]
        })()`)
        expect(ids).toEqual(["_i0R_2_", "_i0R_2_"])
      }
      await waitHydrated(page, "only")
      expect(await page.evaluate<boolean>(`document.getElementById("only-fallback") === null`)).toBe(true)
      expect(requested(page, chunkURL("Eager"))).toBe(true)
      expect(requested(page, chunkURL("Only"))).toBe(true)
      expect(hydrationWarnings(page)).toEqual([])
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "an island page hydrates its load, only, idle, media and visible islands from its own table, never requesting the chunk graph",
      target,
      async (page) => {
        await page.viewport(500, 800)
        await page.gotoScriptFree("/directives")
        await waitHydrated(page, "eager")
        await waitHydrated(page, "only")
        await waitHydrated(page, "idle")
        await waitHydrated(page, "narrow")
        await page.evaluate(`document.getElementById("below").scrollIntoView({ block: "center" })`)
        await waitHydrated(page, "below")
        expect(page.requests.filter((url) => url === chunkGraphURL(server!))).toEqual([])
        expect(page.console.filter((entry) => /specifier/i.test(entry.text))).toEqual([])
        expect(hydrationWarnings(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("an idle island hydrates once the browser is idle", target, async (page) => {
      await page.gotoScriptFree("/directives")
      await waitRequested(page, chunkURL("Idle"))
      await waitHydrated(page, "idle")
      expect(hydrationWarnings(page)).toEqual([])
      expect(page.problems()).toEqual([])
    })

    browserTest("the visible island's chunk is requested only after it scrolls into view", target, async (page) => {
      await page.gotoScriptFree("/directives")
      await waitHydrated(page, "eager")
      const below = chunkURL("Below")
      expect(requested(page, below)).toBe(false)
      await page.evaluate(`document.getElementById("below").scrollIntoView({ block: "center" })`)
      await waitRequested(page, below)
      await waitHydrated(page, "below")
      expect(hydrationWarnings(page)).toEqual([])
      expect(page.problems()).toEqual([])
    })

    browserTest("the media island's chunk is not requested at 1200 px width and is at 500 px", target, async (page) => {
      await page.viewport(1200, 800)
      await page.gotoScriptFree("/directives")
      await waitHydrated(page, "eager")
      const narrow = chunkURL("Narrow")
      expect(requested(page, narrow)).toBe(false)
      await page.viewport(500, 800)
      await waitRequested(page, narrow)
      await waitHydrated(page, "narrow")
      expect(hydrationWarnings(page)).toEqual([])
      expect(page.problems()).toEqual([])
    })

    browserTest("at 500 px the media island hydrates on load", target, async (page) => {
      await page.viewport(500, 800)
      await page.gotoScriptFree("/directives")
      await waitRequested(page, chunkURL("Narrow"))
      await waitHydrated(page, "narrow")
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "an island inside an island hydrates as its own root and keeps its place in the outer one",
      target,
      async (page) => {
        await page.gotoScriptFree("/nested")
        await page.waitFor(
          () =>
            page.evaluate<string | null>(
              `(() => { const button = document.getElementById("counter"); if (!button) return null; button.click(); return button.textContent; })()`,
            ),
          (text) => text !== null && text !== "Inner 5",
          "the inner island to hydrate",
        )
        expect(await page.evaluate<string | null>(`document.getElementById("where")?.textContent ?? null`)).toBe(
          library === "html" ? "nested" : "nested|0||0",
        )
        expect(await page.evaluate<number>(`document.querySelectorAll("#counter").length`)).toBe(1)
        expect(hydrationWarnings(page)).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )

    if (library === "react")
      browserTest(
        "a module's hover directive imports its island's chunk only after mouseenter",
        target,
        async (page) => {
          await page.gotoScriptFree("/hover")
          await waitHydrated(page, "counter")
          const directive = islandChunkURL(server!, "island-directives/hover")
          await waitRequested(page, directive)
          const hover = chunkURL("Hover")
          expect(requested(page, hover)).toBe(false)
          const box = await page.evaluate<{ x: number; y: number }>(
            `(() => { const rect = document.getElementById("hover").getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; })()`,
          )
          // The directive module may still be attaching its listener, so the pointer leaves and enters again until the chunk is requested.
          await page.waitFor(
            async () => {
              await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 })
              await page.session.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...box })
              return requested(page, hover)
            },
            Boolean,
            `a request of ${hover} after mouseenter`,
          )
          await waitHydrated(page, "hover")
          expect(
            await page.evaluate<string | null>(
              `document.querySelector('hamur-island[persist="player"]')?.getAttribute("persist-props") ?? null`,
            ),
          ).toBe("")
          expect(hydrationWarnings(page)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

    const text = (page: Page, id: string) =>
      page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)

    if (library !== "html")
      browserTest(
        'two islands share useState("count"), and the children keep the server\'s nodes',
        target,
        async (page) => {
          await page.gotoScriptFree("/shared")
          await waitHydrated(page, "count-a")
          const first = (await text(page, "count-a"))!
          await page.waitFor(
            () => text(page, "count-b"),
            (value) => value === first,
            "the second island to show the first one's count",
          )
          await page.evaluate(`void (window.__slot = document.getElementById("slot"))`)
          const next = `count ${Number(first.slice("count ".length)) + 1}`
          await page.evaluate(`void document.getElementById("count-b").click()`)
          await page.waitFor(
            () => text(page, "count-a"),
            (value) => value === next,
            "the first island to show the second one's increment",
          )
          expect(await text(page, "count-b")).toBe(next)
          expect(
            await page.evaluate<boolean>(
              `window.__slot === document.getElementById("slot") && window.__slot.isConnected`,
            ),
          ).toBe(true)
          expect(await text(page, "slot")).toBe("HAMUR_ISLAND_SLOT_MARKER_603 children")
          expect(await page.evaluate<number>(`document.querySelectorAll("hamur-slot").length`)).toBe(1)
          expect(hydrationWarnings(page)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

    if (library !== "html")
      browserTest(
        "children shown again hold the server's HTML, and the island inside them hydrates as one root",
        target,
        async (page) => {
          await toggleChildren(page)
          expect(hydrationWarnings(page)).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
  })

/** Hides and shows the first island's children twice, so the library creates its slot element anew, then clicks the island inside them. */
async function toggleChildren(page: Page): Promise<void> {
  const text = (id: string) =>
    page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)
  await page.gotoScriptFree("/shared")
  await page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById("counter"); if (!button) return null; button.click(); return button.textContent; })()`,
      ),
    (value) => value !== null && value !== "Slotted 7",
    "the island inside the children to hydrate",
  )
  for (let round = 0; round < 2; round++) {
    await page.evaluate(`void document.getElementById("toggle-a").click()`)
    await page.waitFor(
      () => text("slot"),
      (value) => value === null,
      "the children to hide",
    )
    await page.evaluate(`void document.getElementById("toggle-a").click()`)
    await page.waitFor(
      () => text("slot"),
      (value) => value === "HAMUR_ISLAND_SLOT_MARKER_603 children",
      "the children to show the server's HTML again",
    )
  }
  expect(await page.evaluate<string>(`document.querySelector("hamur-slot").getAttribute("uid")`)).toBe("si0")
  await page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById("counter"); if (!button) return null; button.click(); return button.textContent; })()`,
      ),
    (value) => value !== null && value !== "Slotted 7",
    "the island inside the children shown again to hydrate",
  )
  expect(await page.evaluate<number>(`document.querySelectorAll("#counter").length`)).toBe(1)
}

/** Records every `securitypolicyviolation` of the page, from before its first script runs. */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__csp = []; document.addEventListener("securitypolicyviolation", (event) => window.__csp.push(event.violatedDirective + " " + event.blockedURI + " " + event.sample), true);`,
  })
  return () => page.evaluate<string[]>("window.__csp")
}

for (const library of ["react", "preact", "vue", "svelte"])
  browserDescribe(`island children under require-trusted-types-for 'script' · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(`islands-${library}`, `islands-${library}-trusted-types`, async (root) => {
        await editFile(root, "hamur.config.ts", (source) =>
          source.replace(
            "export default defineConfig(() => ({",
            "export default defineConfig(() => ({ server: { csp: { trustedTypes: true } },",
          ),
        )
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: `islands-${library}-trusted-types`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest(
      "children shown again are written through the hamur policy with no securitypolicyviolation",
      target,
      async (page) => {
        const violations = await watchViolations(page)
        await toggleChildren(page)
        expect(await violations()).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })

browserDescribe("html islands", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-html", "islands-html")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-html", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest(
    "a page with one island loads that island's chunk and no other, and the counter increments",
    target,
    async (page) => {
      await page.gotoScriptFree("/single")
      const counter = islandChunkURL(server!, "islands/Counter")
      await page.waitFor(async () => page.requests.includes(counter), Boolean, "the request of the Counter chunk")
      await page.waitFor(
        () =>
          page.evaluate<string | null>(
            `(() => { const button = document.getElementById("counter"); if (!button) return null; button.click(); return button.textContent; })()`,
          ),
        (text) => text !== null && text !== "Likes 2",
        "the counter to increment",
      )
      const manifest = (await Bun.file(join(server!.root, ".output/server/manifest.json")).json()) as {
        islands: { chunks: Record<string, unknown> }
      }
      const chunks = Object.keys(manifest.islands.chunks)
        .filter((key) => key.startsWith("islands/"))
        .map((key) => islandChunkURL(server!, key))
      expect(chunks.filter((url) => page.requests.includes(url))).toEqual([counter])
      expect(page.requests).not.toContain(islandChunkURL(server!, "island-app"))
      expect(page.problems()).toEqual([])
    },
  )
})

browserDescribe("a React island beside an html island", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-only", "islands-only")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-only", origin: () => server!.origin, output: () => server?.output() ?? "" }

  const counts = (page: Page, id: string, start: string) =>
    page.waitFor(
      () =>
        page.evaluate<string | null>(
          `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
        ),
      (text) => text !== null && text !== start,
      `${id} to count from ${start}`,
    )

  browserTest(
    "the React island reads useState through the islands' app, and the html island hydrates",
    target,
    async (page) => {
      await page.gotoScriptFree("/mixed")
      await counts(page, "shared", "Shared 5")
      await counts(page, "shown-html", "Shown html 1")
      expect(page.requests).toContain(islandChunkURL(server!, "island-app"))
      expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
      expect(page.problems()).toEqual([])
    },
  )
})

browserDescribe("html islands of react and svelte", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-html-mixed", "islands-html-mixed")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-html-mixed", origin: () => server!.origin, output: () => server?.output() ?? "" }

  const waitHydrated = (page: Page, id: string, start: string) =>
    page.waitFor(
      () =>
        page.evaluate<string | null>(
          `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
        ),
      (text) => text !== null && text !== start,
      `the ${id} island to hydrate`,
    )

  browserTest("a react island, a svelte island and an html island of one page all hydrate", target, async (page) => {
    await page.gotoScriptFree("/")
    await waitHydrated(page, "react-counter", "React 2")
    await waitHydrated(page, "svelte-counter", "Svelte 3")
    await waitHydrated(page, "html-counter", "Html 4")
    expect(page.problems()).toEqual([])
  })
})

browserDescribe("html islands of preact and svelte", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-html-preact", "islands-html-preact")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-html-preact", origin: () => server!.origin, output: () => server?.output() ?? "" }

  const waitHydrated = (page: Page, id: string, start: string) =>
    page.waitFor(
      () =>
        page.evaluate<string | null>(
          `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
        ),
      (text) => text !== null && text !== start,
      `the ${id} island to hydrate`,
    )

  browserTest(
    "a preact island and a svelte island of one page hydrate from their own library chunks",
    target,
    async (page) => {
      await page.gotoScriptFree("/")
      await waitHydrated(page, "preact-counter", "Preact 2")
      await waitHydrated(page, "svelte-counter", "Svelte 3")
      expect(page.problems()).toEqual([])
    },
  )
})

/** The `islands-react-hosts` fixture imports its own packages as `@acme/solid-kit` and `@acme/multi-kit`. */
async function linkReactHostsKits(root: string) {
  await mkdir(join(root, "node_modules/@acme"), { recursive: true })
  await symlink(join(root, "packages/solid-kit"), join(root, "node_modules/@acme/solid-kit"))
  await symlink(join(root, "packages/multi-kit"), join(root, "node_modules/@acme/multi-kit"))
}

const HOP_PAGE = `import { Island, Link } from "@hamur/adapter-react"
import VueCounter from "#app/islands/vue/Counter"

export default function Hop() {
  return (
    <main>
      <h1 id="hop">Hop</h1>
      <Island component={VueCounter} props={{ start: 1, label: "Vue" }} />
      <Link to="/multi">To multi</Link>
    </main>
  )
}
`

browserDescribe("a react app hosting islands of six other libraries", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-react-hosts", "islands-react-hosts", async (root) => {
      await linkReactHostsKits(root)
      await Bun.write(join(root, "app/pages/hop.tsx"), HOP_PAGE)
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-react-hosts", origin: () => server!.origin, output: () => server?.output() ?? "" }

  const text = (page: Page, id: string) =>
    page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)
  const waitHydrated = (page: Page, id: string, start: string) =>
    page.waitFor(
      () =>
        page.evaluate<string | null>(
          `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
        ),
      (value) => value !== null && value !== start,
      `the ${id} island to hydrate`,
    )

  browserTest("every island of the page hydrates with its own library, beside the React page", target, async (page) => {
    await page.goto("/")
    await waitHydrated(page, "vue-counter", "Vue 1")
    await waitHydrated(page, "react-host", "React 1")
    await waitHydrated(page, "svelte-counter", "Svelte 2")
    await waitHydrated(page, "solid-counter", "Solid 3")
    await waitHydrated(page, "angular-counter", "Angular 4")
    await waitHydrated(page, "preact-counter", "Preact 5")
    await waitHydrated(page, "html-counter", "Html 6")
    await page.evaluate(`document.getElementById("kit-counter").scrollIntoView({ block: "center" })`)
    await waitHydrated(page, "kit-counter", "Kit 7")
    expect(page.problems()).toEqual([])
  })

  /** Loads `path`, keeping the island elements and buttons the server wrote, and waits until the islands `mounted` have hydrated. */
  async function loadServerNodes(page: Page, path: string, mounted: string[]): Promise<void> {
    await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
      source: `document.addEventListener("readystatechange", () => { if (document.readyState === "interactive") globalThis.__nodes = [...document.querySelectorAll("hamur-island, hamur-island button")] })`,
    })
    await page.goto(path)
    await page.waitFor(
      () => page.evaluate<string[]>("[...(globalThis.__mounted ?? [])].sort()"),
      (names) => names.join() === mounted.join(),
      `the islands ${mounted.join(" and ")} to hydrate`,
    )
  }
  const keptServerNodes = (page: Page) =>
    page.evaluate<boolean>(
      `(() => { const now = [...document.querySelectorAll("hamur-island, hamur-island button")]; return now.length === globalThis.__nodes.length && now.every((node, at) => node === globalThis.__nodes[at]) })()`,
    )
  async function cleanedUpOnce(page: Page, names: string[]): Promise<void> {
    await page.click("Second")
    await page.waitFor(
      () => page.evaluate<number>("globalThis.__cleanups?.length ?? 0"),
      (length) => length >= names.length,
      "the islands' cleanups",
    )
    await Bun.sleep(100)
    expect(await page.evaluate<string[]>("[...globalThis.__cleanups].sort()")).toEqual(names)
    expect(page.documents).toHaveLength(1)
  }
  const hydrationWarnings = (page: Page) => page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))

  browserTest(
    "a Solid and a Vue island share useState and a store, keep the server's nodes and are each cleaned up once",
    target,
    async (page) => {
      await loadServerNodes(page, "/shared", ["solid", "vue"])
      expect(await keptServerNodes(page)).toBe(true)
      await page.evaluate(`void document.getElementById("solid-shared").click()`)
      await page.waitFor(
        () => text(page, "vue-shared"),
        (value) => value === "Vue 1 1",
        "the Vue island to show the Solid island's increment",
      )
      expect(await text(page, "solid-shared")).toBe("Solid 1 1")
      expect(await keptServerNodes(page)).toBe(true)
      expect(hydrationWarnings(page)).toEqual([])
      await cleanedUpOnce(page, ["solid", "vue"])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a Vue island inside a Solid island keeps the server's nodes, and both are cleaned up once",
    target,
    async (page) => {
      await loadServerNodes(page, "/solid-nested", ["holder", "vue"])
      await page.evaluate(`void document.getElementById("holder-count").click()`)
      await page.evaluate(`void document.getElementById("vue-shared").click()`)
      await page.waitFor(
        async () => [await text(page, "holder-count"), await text(page, "vue-shared")].join(),
        (value) => value === "Holder 1,Vue 1 1",
        "both islands to count",
      )
      expect(await keptServerNodes(page)).toBe(true)
      expect(hydrationWarnings(page)).toEqual([])
      await cleanedUpOnce(page, ["holder", "vue"])
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a client navigation to a page of other foreign islands hydrates them through the chunk graph, read once",
    target,
    async (page) => {
      await page.goto("/hop")
      await waitHydrated(page, "vue-counter", "Vue 1")
      await page.click("To multi")
      await waitHydrated(page, "multi-solid", "Multi Solid 2")
      expect(page.documents).toHaveLength(1)
      expect(page.requests.filter((url) => url === chunkGraphURL(server!))).toHaveLength(1)
      expect(page.requests).toContain(islandChunkURL(server!, "islands/solid/MultiTally"))
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "a client navigation that changes the island chosen from a glob mounts the next one",
    target,
    async (page) => {
      await page.goto("/pick?library=solid")
      await waitHydrated(page, "solid-counter", "Picked 8")
      await page.click("Vue example")
      await waitHydrated(page, "vue-counter", "Picked 8")
      expect(await text(page, "solid-counter")).toBeNull()
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "one package's React file hydrates in the page and its Solid file in a Solid island",
    target,
    async (page) => {
      await page.goto("/multi")
      await waitHydrated(page, "multi-react", "Multi React 1")
      await waitHydrated(page, "multi-solid", "Multi Solid 2")
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("new props from the React page reach the Vue island, which keeps its state", target, async (page) => {
    await page.goto("/")
    await waitHydrated(page, "vue-counter", "Vue 1")
    const before = await text(page, "vue-counter")
    await page.click("React 1")
    await page.waitFor(
      () => text(page, "vue-counter"),
      (value) => value === `Vue ${Number(before!.split(" ")[1]) + 10}`,
      "the Vue island to take the new start",
    )
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "a link inside the Vue island navigates in the client, and back shows the islands again",
    target,
    async (page) => {
      await page.goto("/")
      await waitHydrated(page, "svelte-counter", "Svelte 2")
      await page.evaluate(`window.__kept = true`)
      await page.click("Second")
      await page.waitFor(
        () => text(page, "second"),
        (value) => value === "Second",
        "the second page",
      )
      expect(await page.evaluate<boolean>(`window.__kept === true`)).toBe(true)
      await page.back()
      await page.waitFor(
        () => text(page, "solid-counter"),
        (value) => value !== null,
        "the islands to come back",
      )
      await waitHydrated(page, "solid-counter", "Solid 3")
      expect(await page.evaluate<boolean>(`window.__kept === true`)).toBe(true)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("an island of a layer's library folder hydrates", target, async (page) => {
    await page.goto("/layer")
    await waitHydrated(page, "layer-badge", "Layer 0")
    expect(page.problems()).toEqual([])
  })
})

/** A button that calls `useRouter().navigate` in an island, and shows the message of the error it throws. */
const NAVIGATE_FILES = {
  "app/islands/solid/Go.tsx": `import { useRouter } from "@hamur/adapter-solid"
import { createSignal } from "solid-js"

export default function Go() {
  const router = useRouter()
  const [said, setSaid] = createSignal("")
  const go = () => {
    try {
      void router.navigate("/second")
    } catch (error) {
      setSaid((error as Error).message)
    }
  }
  return (
    <button type="button" id="solid-go" onClick={go}>
      {\`Solid go \${said()}\`}
    </button>
  )
}
`,
  "app/islands/vue/Go.vue": `<script setup lang="ts">
import { useRouter } from "@hamur/adapter-vue"
import { ref } from "vue"

const router = useRouter()
const said = ref("")
const go = () => {
  try {
    void router.navigate("/second")
  } catch (error) {
    said.value = (error as Error).message
  }
}
</script>

<template>
  <button type="button" id="vue-go" @click="go">{{ \`Vue go \${said}\` }}</button>
</template>
`,
  "app/pages/go.tsx": `import { Island } from "@hamur/adapter-react"
import SolidGo from "#app/islands/solid/Go"
import VueGo from "#app/islands/vue/Go"

export default function Go() {
  return (
    <main>
      <Island component={SolidGo} />
      <Island component={VueGo} />
    </main>
  )
}
`,
  "app/pages/go-islands.tsx": `import { Island } from "@hamur/adapter-react"
import SolidGo from "#app/islands/solid/Go"
import VueGo from "#app/islands/vue/Go"

export const meta = { hydrate: "islands" }

export default function GoIslands() {
  return (
    <main>
      <Island component={SolidGo} />
      <Island component={VueGo} />
    </main>
  )
}
`,
  "app/pages/second.tsx": `import { Island } from "@hamur/adapter-react"
import SolidCounter from "#app/islands/solid/Counter"
import VueCounter from "#app/islands/vue/Counter"

export default function Second() {
  return (
    <main>
      <h1 id="second">Second</h1>
      <Island component={SolidCounter} props={{ start: 8, label: "Next Solid" }} />
      <Island component={VueCounter} props={{ start: 9, label: "Next Vue" }} />
    </main>
  )
}
`,
}

browserDescribe("useRouter().navigate in an island of another library", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-react-hosts", "islands-react-navigate", async (root) => {
      await linkReactHostsKits(root)
      for (const [file, source] of Object.entries(NAVIGATE_FILES)) await Bun.write(join(root, file), source)
      await editFile(root, "hamur.config.ts", (source) =>
        source.replace('framework: "react",', 'framework: "react",\n  islands: true,'),
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = {
    label: "islands-react-navigate",
    origin: () => server!.origin,
    output: () => server?.output() ?? "",
  }

  const clickUntil = (page: Page, id: string, done: string, what: string) =>
    page.waitFor(
      () =>
        page.evaluate<boolean>(
          `(() => { if (${done}) return true; document.getElementById(${JSON.stringify(id)})?.click(); return false; })()`,
        ),
      Boolean,
      what,
    )

  for (const library of ["solid", "vue"])
    browserTest(
      `from the ${library} island of a full page it navigates with no document load`,
      target,
      async (page) => {
        await page.goto("/go")
        await page.evaluate(`window.__kept = true`)
        await clickUntil(page, `${library}-go`, `document.getElementById("second")`, "the second page")
        for (const [id, start] of [
          ["solid-counter", "Next Solid 8"],
          ["vue-counter", "Next Vue 9"],
        ] as const)
          await clickUntil(
            page,
            id,
            `(document.getElementById("${id}")?.textContent ?? ${JSON.stringify(start)}) !== ${JSON.stringify(start)}`,
            `the ${id} island of the next page to mount`,
          )
        expect(await page.evaluate<boolean>(`window.__kept === true`)).toBe(true)
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )

  for (const library of ["solid", "vue"])
    browserTest(`from the ${library} island of an island page it throws`, target, async (page) => {
      await page.gotoScriptFree("/go-islands")
      await clickUntil(
        page,
        `${library}-go`,
        `document.getElementById("${library}-go")?.textContent?.includes("navigate() is not available in an island; call navigateTo(to) of hamur/app")`,
        "the error the island shows",
      )
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    })
})

browserDescribe("a react app hosting Angular islands of a layer beside it, on an Angular package in source", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-angular-layer", "islands-angular-layer", angularWorkspace)
  }, SERVER_TIMEOUT)
  afterAll(async () => {
    const root = server?.root
    await server?.stop()
    if (root) await rm(workspaceOf(root), { recursive: true, force: true })
  })
  const target = { label: "islands-angular-layer", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest("the layer's island and the package's dialog and tabs hydrate", target, async (page) => {
    await page.goto("/")
    await page.waitFor(
      () =>
        page.evaluate<string | null>(
          `(() => { const button = document.getElementById("layer-counter"); if (!button) return null; button.click(); return button.textContent; })()`,
        ),
      (text) => text !== null && text !== "Layer 4",
      "the layer's island to hydrate",
    )
    await page.waitFor(
      () =>
        page.evaluate<string | null>(
          `(() => { const dialog = document.querySelector("[role=dialog]"); if (dialog) return dialog.textContent; [...document.querySelectorAll("button")].find((node) => node.textContent === "View notifications")?.click(); return null; })()`,
        ),
      (text) => text?.includes("You are all caught up.") === true,
      "the dialog to open",
    )
    await page.waitFor(
      () =>
        page.evaluate<string | null>(
          `(() => { const tab = [...document.querySelectorAll("[role=tab]")].find((node) => node.textContent === "Projects"); tab?.click(); return tab?.getAttribute("aria-selected") ?? null; })()`,
        ),
      (selected) => selected === "true",
      "the tabs to switch",
    )
    expect(page.problems()).toEqual([])
  })

  browserTest("a field a package class sets from its base constructor survives hydration", target, async (page) => {
    await page.goto("/examples/DefineFields")
    await page.waitFor(
      () =>
        page.evaluate<string | null>(
          `(() => { const button = document.getElementById("fields-count"); if (!button) return null; button.click(); return button.textContent; })()`,
        ),
      (text) => text !== null && text !== "Count 0",
      "the island to hydrate",
    )
    expect(await page.evaluate<string | null>(`document.getElementById("fields-label")?.textContent ?? null`)).toBe(
      "Set from the base constructor",
    )
    expect(page.problems()).toEqual([])
  })
})

for (const [host, first, second] of [
  ["preact", "react", "solid"],
  ["solid", "react", "preact"],
  ["vue", "react", "svelte"],
  ["svelte", "vue", "solid"],
  ["angular", "react", "vue"],
  ["html", "react", "svelte"],
  ["qwik", "react", "solid"],
] as const)
  browserDescribe(`a ${host} app hosting ${first} and ${second} islands`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture(`islands-host-${host}`, `islands-host-${host}`)
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: `islands-host-${host}`, origin: () => server!.origin, output: () => server?.output() ?? "" }
    const label = (library: string) => `${library[0]!.toUpperCase()}${library.slice(1)}`

    const hydrated = (page: Page, starts: readonly [number, number]) =>
      Promise.all(
        (
          [
            [first, starts[0]],
            [second, starts[1]],
          ] as const
        ).map(([library, start]) =>
          page.waitFor(
            () =>
              page.evaluate<string | null>(
                `(() => { const button = document.getElementById(${JSON.stringify(`${library}-counter`)}); if (!button) return null; button.click(); return button.textContent; })()`,
              ),
            (value) => value !== null && value !== `${label(library)} ${start}`,
            `the ${library} island to hydrate from ${start}`,
          ),
        ),
      )

    browserTest("both islands hydrate with their own library", target, async (page) => {
      await page.goto("/")
      await hydrated(page, [1, 2])
      expect(page.problems()).toEqual([])
    })

    if (host === "svelte")
      browserTest(
        "the page hydrates the island elements the server wrote and the islands hydrate their nodes",
        target,
        async (page) => {
          await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
            source: `globalThis.__servers = []; globalThis.__buttons = []; document.addEventListener("readystatechange", () => { if (document.readyState !== "interactive") return; for (const el of document.querySelectorAll("hamur-island")) { el.__server = true; globalThis.__servers.push(el.getAttribute("uid")); globalThis.__buttons.push(el.querySelector("button")) } })`,
          })
          await page.goto("/")
          await hydrated(page, [1, 2])
          const servers = await page.evaluate<string[]>("globalThis.__servers")
          expect(servers).toHaveLength(2)
          expect(
            await page.evaluate<Array<[boolean, string | null, string | null]>>(
              `[...document.querySelectorAll("hamur-island")].map((el) => [el.__server === true, el.getAttribute("uid"), el.getAttribute("ssr")])`,
            ),
          ).toEqual(servers.map((uid) => [true, uid, ""]))
          expect(
            await page.evaluate<boolean[]>(
              `globalThis.__buttons.map((button) => button.isSameNode(document.getElementById(button.id)))`,
            ),
          ).toEqual([true, true])
          expect(page.problems()).toEqual([])
        },
      )

    if (host === "svelte")
      browserTest(
        "an island whose own HTML begins and ends with comments keeps them, and hydrates without a mismatch",
        target,
        async (page) => {
          await page.goto("/comments")
          for (const [id, start] of [
            ["vue-fragment", "Fragment 1"],
            ["html-commented", "Commented 2"],
          ] as const)
            await page.waitFor(
              () =>
                page.evaluate<string | null>(
                  `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
                ),
              (text) => text !== null && text !== start,
              `${id} to count from ${start}`,
            )
          expect(
            await page.evaluate<Array<[string, string, string, string]>>(
              `[...document.querySelectorAll("hamur-island")].map((el) => [el.firstChild.nodeType + el.firstChild.data, el.lastChild.nodeType + el.lastChild.data, String(el.childNodes.length), el.getAttribute("library")])`,
            ),
          ).toEqual([
            ["8[", "8]", "4", "vue"],
            ["8", "8commented-end", "3", "html"],
          ])
          expect(page.problems()).toEqual([])
        },
      )

    if (host === "svelte" || host === "angular" || host === "qwik")
      browserTest(
        "after a client navigation the next page's islands mount with their own library",
        target,
        async (page) => {
          await page.goto("/")
          await hydrated(page, [1, 2])
          await page.evaluate(`window.__kept = true`)
          await page.click("Other")
          await page.waitFor(
            () => heading(page),
            (value) => value === "Other",
            "the other page",
          )
          await hydrated(page, [11, 12])
          expect(await page.evaluate<boolean>(`window.__kept === true`)).toBe(true)
          expect(page.problems()).toEqual([])
        },
      )

    if (host === "preact")
      browserTest(
        'after a client navigation an island with on="visible" keeps its directive and waits to be seen',
        target,
        async (page) => {
          await page.goto("/")
          await hydrated(page, [1, 2])
          await page.click("Visible")
          await page.waitFor(
            () => heading(page),
            (value) => value === "Visible",
            "the visible page",
          )
          expect(
            await page.evaluate<string | null>(
              `document.querySelector('[library="react"]')?.getAttribute("on") ?? null`,
            ),
          ).toBe("visible")
          expect(await page.evaluate<boolean>(`document.getElementById("react-counter") === null`)).toBe(true)
          // The navigation scrolls to the top once its page shows, maybe after a first scroll here.
          await page.waitFor(
            () =>
              page.evaluate<string | null>(
                `(() => { scrollTo(0, document.documentElement.scrollHeight); const button = document.getElementById("react-counter"); if (!button) return null; button.click(); return button.textContent; })()`,
              ),
            (value) => value !== null && value !== "React 21",
            "the react island to hydrate once seen",
          )
          expect(page.problems()).toEqual([])
        },
      )

    if (host === "qwik") {
      const nodes = `document.addEventListener("readystatechange", () => { if (document.readyState === "interactive") globalThis.__buttons = [...document.querySelectorAll("hamur-island button")] })`
      const kept = (page: Page) =>
        page.evaluate<boolean[]>(
          `globalThis.__buttons.map((button) => button.isSameNode(document.getElementById(button.id)))`,
        )

      browserTest(
        "the islands hydrate the server's nodes, a Qwik control beside them resumes, and new props reach an island",
        target,
        async (page) => {
          await page.session.send("Page.addScriptToEvaluateOnNewDocument", { source: nodes })
          await page.goto("/")
          await hydrated(page, [1, 2])
          expect(await kept(page)).toEqual([true, true])
          await page.click("Qwik 0")
          await page.waitFor(
            () =>
              page.evaluate<boolean>(
                `[...document.querySelectorAll("button")].some((button) => button.textContent.trim() === "Qwik 1")`,
              ),
            Boolean,
            "the Qwik button to count",
          )
          await page.click("Rename")
          await page.waitFor(
            () => page.evaluate<string | null>(`document.getElementById("react-counter")?.textContent ?? null`),
            (value) => value?.startsWith("View ") === true,
            "the react island to take the new label",
          )
          expect(await kept(page)).toEqual([true, true])
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        'an island with on="visible" hydrates once seen, on a page whose client has not started',
        target,
        async (page) => {
          await page.session.send("Page.addScriptToEvaluateOnNewDocument", { source: nodes })
          await page.gotoScriptFree("/visible")
          await page.waitFor(
            () => page.evaluate<boolean>(`customElements.get("hamur-island") !== undefined`),
            Boolean,
            "the island element to be defined",
          )
          expect(await page.evaluate<boolean>("Boolean(history.state?.hamurKey)")).toBe(false)
          await page.waitFor(
            () =>
              page.evaluate<string | null>(
                `(() => { scrollTo(0, document.documentElement.scrollHeight); const button = document.getElementById("react-counter"); button.click(); return button.textContent; })()`,
              ),
            (value) => value !== "React 21",
            "the react island to hydrate once seen",
          )
          expect(await kept(page)).toEqual([true])
          expect(page.problems()).toEqual([])
        },
      )
    }

    if (host === "angular")
      browserTest("new props from the Angular page reach the Vue island", target, async (page) => {
        await page.goto("/")
        await hydrated(page, [1, 2])
        await page.click("Rename")
        await page.waitFor(
          () => page.evaluate<string | null>(`document.getElementById("vue-counter")?.textContent ?? null`),
          (value) => value?.startsWith("View ") === true,
          "the Vue island to take the new label",
        )
        expect(page.problems()).toEqual([])
      })
  })

for (const cdn of [false, true])
  browserDescribe(
    `a hover on a link to a prerendered page with foreign islands${cdn ? ", under app.cdnURL" : ""}`,
    () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      let root = ""
      let cdnServer: ReturnType<typeof Bun.serve> | undefined
      let cdnOrigin = ""
      beforeAll(async () => {
        if (cdn) {
          cdnServer = Bun.serve({
            port: 0,
            hostname: "127.0.0.1",
            async fetch(request) {
              const { pathname } = new URL(request.url)
              const file =
                root && pathname.startsWith("/_hamur/") ? Bun.file(join(root, ".output/public", pathname)) : undefined
              const headers = { "access-control-allow-origin": "*" }
              if (!file || !(await file.exists())) return new Response("Not found", { status: 404, headers })
              return new Response(file, { headers })
            },
          })
          cdnOrigin = `http://127.0.0.1:${cdnServer.port}`
        }
        const label = `islands-host-preact-prefetch${cdn ? "-cdn" : ""}`
        server = await previewFixture("islands-host-preact", label, async (at) => {
          root = at
          await Bun.write(
            join(at, "hamur.config.ts"),
            `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "preact", experimental: { islandLibraries: ["react", "solid"] }, routeRules: { "/later": { prerender: true } }${cdn ? `, app: { cdnURL: ${JSON.stringify(`${cdnOrigin}/`)} }` : ""} }))`,
          )
          await Bun.write(
            join(at, "app/islands/react/Later.tsx"),
            `import { useState } from "react"
export default function Later({ start }: { start: number }) {
  const [count, setCount] = useState(start)
  return <button type="button" id="later-counter" onClick={() => setCount(count + 1)}>{\`Later \${count}\`}</button>
}`,
          )
          await Bun.write(
            join(at, "app/pages/from.tsx"),
            `import { Island, Link } from "@hamur/adapter-preact"
import Second from "#app/islands/solid/Counter"
export default function From() {
  return <main><h1>From</h1><Island component={Second} props={{ start: 2, label: "Solid" }} /><Link to="/later" prefetchOn="interaction">Later</Link></main>
}`,
          )
          await Bun.write(
            join(at, "app/pages/later.tsx"),
            `import { Island } from "@hamur/adapter-preact"
import Later from "#app/islands/react/Later"
import Below from "#app/islands/react/Counter"

export default function LaterPage() {
  return <main><h1>Later</h1><Island component={Later} props={{ start: 5 }} /><div style={{ height: "300vh" }} /><Island component={Below} props={{ start: 7, label: "Below" }} on="visible" /></main>
}`,
          )
        })
      }, SERVER_TIMEOUT)
      afterAll(async () => {
        await server?.stop()
        cdnServer?.stop(true)
      })
      const target = {
        label: `islands-host-preact-prefetch${cdn ? "-cdn" : ""}`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }
      /** Where the browser loads island chunk `key` from: the CDN under `app.cdnURL`, else the app's origin. */
      const chunkURL = (key: string) => {
        const url = islandChunkURL(server!, key)
        return cdn ? `${cdnOrigin}${new URL(url).pathname}` : url
      }

      browserTest(
        "the hover preloads the chunks of the target's islands that start at once, and the click requests no chunk, payload file or params file",
        target,
        async (page) => {
          await page.goto("/from")
          await page.waitFor(
            () => page.evaluate<string | null>(`document.getElementById("solid-counter")?.textContent ?? null`),
            (value) => value !== null,
            "the solid island",
          )
          const chunks = ["islands/react/Later", "island-libraries/react"].map(chunkURL)
          await page.evaluate(
            `document.querySelector('a[href="/later"]').dispatchEvent(new MouseEvent("mouseover", { bubbles: true }))`,
          )
          await page.waitFor(
            async () => chunks.every((url) => page.requests.includes(url)),
            Boolean,
            "the island chunks of /later",
          )
          expect(page.requests.some((url) => new URL(url).pathname === "/later/_payload.json")).toBe(true)
          await page.settle()
          expect(page.requests).not.toContain(chunkURL("islands/react/Counter"))
          const before = page.requests.length
          await page.click("Later")
          await page.waitFor(
            () => heading(page),
            (value) => value === "Later",
            "the later page",
          )
          await page.waitFor(
            () =>
              page.evaluate<string | null>(
                `(() => { const button = document.getElementById("later-counter"); if (!button) return null; button.click(); return button.textContent; })()`,
              ),
            (value) => value !== null && value !== "Later 5",
            "the later island to hydrate",
          )
          const after = page.requests.slice(before).map((url) => new URL(url).pathname)
          expect(after.filter((path) => path.endsWith(".js") || path.endsWith(".json"))).toEqual([])
          if (cdn) expect(page.requests.filter((url) => url.startsWith(`${server!.origin}/_hamur/`))).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    },
  )

browserDescribe('an angular app under appId "acme" hosting react and vue islands', () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-host-angular", "islands-host-angular-acme", async (root) => {
      await editFile(root, "hamur.config.ts", (source) =>
        source.replace("export default defineConfig(() => ({", 'export default defineConfig(() => ({ appId: "acme",'),
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = {
    label: "islands-host-angular-acme",
    origin: () => server!.origin,
    output: () => server?.output() ?? "",
  }
  const counter = (page: Page, id: string, start: number) =>
    page.waitFor(
      () =>
        page.evaluate<string | null>(
          `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
        ),
      (value) => value !== null && !value.endsWith(` ${start}`),
      `${id} to hydrate from ${start}`,
    )

  browserTest("the islands hydrate, and mount in acme-island after a client navigation", target, async (page) => {
    await page.session.send("Page.navigate", { url: `${target.origin()}/` })
    await page.waitFor(
      () => page.evaluate<boolean>(`document.readyState === "complete" && Boolean(history.state?.acmeKey)`),
      Boolean,
      "the client to start",
    )
    await counter(page, "react-counter", 1)
    await counter(page, "vue-counter", 2)
    await page.click("Other")
    await page.waitFor(
      () => heading(page),
      (value) => value === "Other",
      "the other page",
    )
    await counter(page, "react-counter", 11)
    await counter(page, "vue-counter", 12)
    expect(await page.evaluate<number>(`document.querySelectorAll("acme-island").length`)).toBe(2)
    expect(page.problems()).toEqual([])
  })
})

browserDescribe("a swap pop the browser animated · react", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-react", "islands-react-swap-ua", async (root) => {
      await Bun.write(
        join(root, "hamur.config.ts"),
        `import hover from "./modules/hover/module.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({ framework: "react", islands: true, use: [hover()], app: { viewTransition: true } }))
`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-react-swap-ua", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest(
    "Back starts a view transition, and none when the browser says it animated the pop",
    target,
    async (page) => {
      await page.gotoScriptFree("/swap-a")
      await page.evaluate(
        `void (window.__views = 0, document.startViewTransition = ((start) => function (...args) { window.__views++; return start.apply(this, args) })(document.startViewTransition))`,
      )
      const back = async (animated: boolean) => {
        await page.evaluate(`document.querySelector('a[href="/swap-b"]').click()`)
        await page.waitFor(
          () => heading(page),
          (text) => text === "Swap B",
          "Swap B",
        )
        await page.evaluate(
          `window.__animated = ${animated}; window.__views = 0; Object.defineProperty(PopStateEvent.prototype, "hasUAVisualTransition", { configurable: true, get: () => window.__animated }); undefined`,
        )
        await page.evaluate("history.back()")
        await page.waitFor(
          () => heading(page),
          (text) => text === "Swap A",
          "Swap A",
        )
        await page.waitFor(
          () => page.evaluate<boolean>("document.getAnimations().length === 0"),
          Boolean,
          "no animation",
        )
        return page.evaluate<number>("window.__views")
      }
      expect(await back(true)).toBe(0)
      expect(await back(false)).toBe(1)
    },
  )
})

/** Records the URL of each `fetch` the page makes from here on. */
const countFetches = (page: Page) =>
  page.evaluate(
    `void (window.__fetches = [], window.fetch = ((fetch) => (input, init) => (window.__fetches.push(new URL(String(input), location.href).href), fetch(input, init)))(window.fetch))`,
  )
const heading = (page: Page) => page.evaluate<string | null>(`document.querySelector("h1")?.textContent ?? null`)

browserDescribe("swaps between island pages · react", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-react", "islands-react-swap")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-react-swap", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest(
    "a swap makes one fetch and no document load, keeps the persisted island's playing audio and hydrates the new page's island",
    target,
    async (page) => {
      await page.gotoScriptFree("/swap-a")
      const playing = () =>
        page.evaluate<boolean>(
          `(() => { const audio = document.getElementById("audio"); return !!audio && !audio.paused && audio.currentTime > 0; })()`,
        )
      await page.waitFor(
        async () => {
          if (await playing()) return true
          const label = await page.evaluate<string | null>(`document.getElementById("play")?.textContent ?? null`)
          if (label) await page.click(label)
          return false
        },
        Boolean,
        "the persisted player to hydrate and play",
      )
      await page.evaluate(`void (window.__audio = document.getElementById("audio"), window.__kept = "kept")`)
      const before = await page.evaluate<number>(`document.getElementById("audio").currentTime`)
      const documents = page.documents.length
      await countFetches(page)
      await page.click("To B")
      await page.waitFor(
        () => heading(page),
        (text) => text === "Swap B",
        "the swap to show Swap B",
      )
      expect(await page.evaluate<string>("location.pathname")).toBe("/swap-b")
      expect(page.documents.length).toBe(documents)
      expect(await page.evaluate<string[]>("window.__fetches")).toEqual([new URL("/swap-b", server!.origin).href])
      expect(
        await page.evaluate<boolean>(
          `window.__kept === "kept" && window.__audio === document.getElementById("audio") && window.__audio.isConnected && !window.__audio.paused`,
        ),
      ).toBe(true)
      await page.waitFor(
        () => page.evaluate<number>(`document.getElementById("audio").currentTime`),
        (time) => time > before + 0.3,
        "the kept audio to keep playing",
      )
      expect(await page.evaluate<number>(`document.querySelectorAll('hamur-island[persist="player"]').length`)).toBe(1)
      await page.waitFor(
        () =>
          page.evaluate<string | null>(
            `(() => { const button = document.getElementById("counter"); if (!button) return null; button.click(); return button.textContent; })()`,
          ),
        (text) => text !== null && text !== "B 0",
        "the new page's counter to hydrate",
      )
      expect(page.requests.filter((url) => url === chunkGraphURL(server!))).toEqual([])
      await page.back()
      await page.waitFor(
        () => heading(page),
        (text) => text === "Swap A",
        "back to swap to Swap A",
      )
      expect(page.documents.length).toBe(documents)
      expect(
        await page.evaluate<boolean>(`window.__audio === document.getElementById("audio") && !window.__audio.paused`),
      ).toBe(true)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a swap and Back are announced in the route announcer's region", target, async (page) => {
    await page.gotoScriptFree("/swap-a")
    const announced = (text: string) =>
      page.waitFor(
        () =>
          page.evaluate<string[]>(
            `[...document.querySelectorAll("#__hamur_announcer")].map((node) => node.textContent)`,
          ),
        (texts) => texts.length === 1 && texts[0] === text,
        `one region that says ${text}`,
      )
    await page.click("To B")
    await announced("Swap B")
    await page.back()
    await announced("Swap A")
    expect(page.problems()).toEqual([])
  })

  browserTest("a hover fetches the document that the click swaps in, once", target, async (page) => {
    await page.gotoScriptFree("/swap-find")
    const wanted = new URL("/swap-b", server!.origin).href
    const asked = () => page.requests.filter((url) => url === wanted).length
    const documents = page.documents.length
    await page.waitFor(
      async () => {
        if (asked()) return true
        await page.evaluate(
          `document.querySelector('a[href="/swap-b"]').dispatchEvent(new MouseEvent("mouseover", { bubbles: true, composed: true }))`,
        )
        return asked() > 0
      },
      Boolean,
      "the hover to fetch /swap-b",
    )
    expect(await heading(page)).toBe("Swap find")
    await page.click("To B early")
    await page.waitFor(
      () => heading(page),
      (text) => text === "Swap B",
      "the swap to show Swap B",
    )
    expect(asked()).toBe(1)
    expect(page.documents.length).toBe(documents)
    expect(page.problems()).toEqual([])
  })

  browserTest(
    "a search form swaps with no document load, its fields and button as the query, and the kept island plays on",
    target,
    async (page) => {
      await page.gotoScriptFree("/swap-find")
      const playing = () =>
        page.evaluate<boolean>(
          `(() => { const audio = document.getElementById("audio"); return !!audio && !audio.paused && audio.currentTime > 0; })()`,
        )
      await page.waitFor(
        async () => {
          if (await playing()) return true
          const label = await page.evaluate<string | null>(`document.getElementById("play")?.textContent ?? null`)
          if (label) await page.click(label)
          return false
        },
        Boolean,
        "the persisted player to hydrate and play",
      )
      await page.evaluate(`void (window.__audio = document.getElementById("audio"))`)
      const documents = page.documents.length
      await page.click("Find")
      await page.waitFor(
        () => heading(page),
        (text) => text === "Found blue hats from find",
        "the answer of the search",
      )
      expect(await page.evaluate<string>("location.pathname + location.search")).toBe(
        "/swap-found?q=blue+hats&from=find",
      )
      expect(page.documents.length).toBe(documents)
      expect(
        await page.evaluate<boolean>(`window.__audio === document.getElementById("audio") && !window.__audio.paused`),
      ).toBe(true)
      expect(page.problems()).toEqual([])
    },
  )

  for (const { path, swaps } of [
    { path: "/swap-find", swaps: true },
    { path: "/go", swaps: false },
  ])
    browserTest(
      `navigateTo in an island ${swaps ? "swaps on a page with data-hamur-swap" : "loads the document on a page without data-hamur-swap"}`,
      target,
      async (page) => {
        await page.gotoScriptFree(path)
        const documents = page.documents.length
        await page.click("Go to B")
        await page.waitFor(
          () => heading(page),
          (text) => text === "Swap B",
          "navigateTo to show Swap B",
        )
        expect(page.documents.length).toBe(documents + (swaps ? 0 : 1))
        expect(page.problems()).toEqual([])
      },
    )

  browserTest("Back after a reload lands where the swapped-from entry was left", target, async (page) => {
    await page.viewport(1000, 60)
    await page.gotoScriptFree("/swap-a")
    await page.waitFor(
      async () => (await page.evaluate(`scrollTo(0, 30)`), page.scrollY()),
      (y) => y === 30,
      "scrollY 30",
    )
    await page.evaluate(`document.querySelector('a[href="/swap-b"]').click()`)
    await page.waitFor(
      () => heading(page),
      (text) => text === "Swap B",
      "the swap to show Swap B",
    )
    await page.evaluate("window.beforeReload = true")
    await page.session.send("Page.reload", { ignoreCache: true })
    await page.waitFor(
      () => page.evaluate<boolean>(`!window.beforeReload && document.readyState === "complete"`),
      Boolean,
      "the reloaded document",
    )
    await page.back()
    await page.waitFor(
      () => heading(page),
      (text) => text === "Swap A",
      "Swap A",
    )
    await page.waitFor(
      () => page.scrollY(),
      (y) => y === 30,
      "scrollY 30",
    )
  })

  browserTest(
    "a Back before the swap module started reloads the page of the entry and restores its position",
    target,
    async (page) => {
      await page.viewport(1000, 60)
      await page.gotoScriptFree("/swap-a")
      await page.waitFor(
        async () => (await page.evaluate(`scrollTo(0, 30)`), page.scrollY()),
        (y) => y === 30,
        "scrollY 30",
      )
      await page.evaluate(`document.querySelector('a[href="/swap-b"]').click()`)
      await page.waitFor(
        () => heading(page),
        (text) => text === "Swap B",
        "the swap to show Swap B",
      )
      await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
        source: `document.addEventListener("readystatechange", () => {
        if (document.readyState !== "interactive" || sessionStorage.getItem("went-back")) return
        sessionStorage.setItem("went-back", "1")
        history.back()
      })`,
      })
      await page.session.send("Page.reload", { ignoreCache: true })
      await page.waitFor(
        () => heading(page),
        (text) => text === "Swap A",
        "Swap A",
      )
      await page.waitFor(
        () => page.scrollY(),
        (y) => y === 30,
        "scrollY 30",
      )
    },
  )

  browserTest("Back to a native #hash entry that was left by a hash lands where it arrived", target, async (page) => {
    await page.viewport(1000, 60)
    await page.gotoScriptFree("/swap-a")
    const stamped = () => page.evaluate<boolean>(`Boolean(history.state?.__hamurSwap)`)
    await page.waitFor(
      async () => (await page.evaluate(`scrollTo(0, 30)`), page.scrollY()),
      (y) => y === 30,
      "scrollY 30",
    )
    await page.evaluate(`location.hash = "#first"`)
    await page.waitFor(stamped, Boolean, "the first hash entry stamped")
    await page.evaluate(`scrollTo(0, 0)`)
    await page.evaluate(`location.hash = "#second"`)
    await page.evaluate(`document.querySelector('a[href="/swap-b"]').click()`)
    await page.waitFor(
      () => heading(page),
      (text) => text === "Swap B",
      "the swap to show Swap B",
    )
    await page.evaluate("history.go(-2)")
    await page.waitFor(
      () => heading(page),
      (text) => text === "Swap A",
      "Swap A",
    )
    await page.waitFor(
      () => page.scrollY(),
      (y) => y === 30,
      "scrollY 30",
    )
    expect(await page.evaluate<string>("location.hash")).toBe("#first")
  })

  browserTest(
    "a swap is at the top, and Back at the saved value, under scroll-behavior: smooth",
    target,
    async (page) => {
      await page.viewport(1000, 60)
      await page.gotoScriptFree("/swap-a")
      await page.evaluate(
        `document.head.insertAdjacentHTML("beforeend", "<style>html { scroll-behavior: smooth }</style>")`,
      )
      await page.waitFor(
        async () => (await page.evaluate(`scrollTo({ top: 30, behavior: "instant" })`), page.scrollY()),
        (y) => y === 30,
        "scrollY 30",
      )
      const frameAfterHeading = (text: string, action: string) =>
        page.evaluate<number>(
          `new Promise((resolve) => {
          const poll = () =>
            document.querySelector("h1")?.textContent === ${JSON.stringify(text)}
              ? requestAnimationFrame(() => resolve(scrollY))
              : requestAnimationFrame(poll)
          ${action}
          poll()
        })`,
        )
      expect(await frameAfterHeading("Swap B", `document.querySelector('a[href="/swap-b"]').click()`)).toBe(0)
      expect(await frameAfterHeading("Swap A", "history.back()")).toBe(30)
    },
  )

  browserTest("a swap to a page with a #hash that names no element is at the top", target, async (page) => {
    await page.viewport(1000, 60)
    await page.gotoScriptFree("/swap-a")
    await page.evaluate(
      `document.querySelector("nav").insertAdjacentHTML("beforeend", '<a id="nope" href="/swap-b#nope">Nope</a>')`,
    )
    await page.waitFor(
      async () => (await page.evaluate(`scrollTo({ top: 30, behavior: "instant" })`), page.scrollY()),
      (y) => y === 30,
      "scrollY 30",
    )
    await page.evaluate(`document.getElementById("nope").click()`)
    await page.waitFor(
      () => heading(page),
      (text) => text === "Swap B",
      "Swap B",
    )
    expect(await page.scrollY()).toBe(0)
  })

  const playButton = (page: Page) =>
    page.evaluate<string | null>(`document.getElementById("play")?.textContent ?? null`)
  const startedPlayer = async (page: Page) => {
    await page.gotoScriptFree("/swap-c")
    await page.waitFor(
      async () => {
        const label = await playButton(page)
        if (label?.startsWith("Player C") && !label.endsWith(" 0")) return label
        if (label) await page.click(label)
        return null
      },
      (label) => label !== null,
      "the persisted player to hydrate and count a play",
    )
    return page.evaluate<string>(
      `(window.__player = document.querySelector('hamur-island[persist="player"]'), document.getElementById("play").textContent.split(" ").pop())`,
    )
  }

  browserTest("a page without islands swaps in, and Back brings the islands with it", target, async (page) => {
    await page.gotoScriptFree("/swap-a")
    const count = () =>
      page.evaluate<string | null>(
        `document.querySelector('hamur-island[component$="Counter"] button')?.textContent ?? null`,
      )
    const counted = async (what: string) => {
      const first = await count()
      await page.waitFor(
        async () => {
          await page.evaluate(`document.querySelector('hamur-island[component$="Counter"] button')?.click()`)
          return count()
        },
        (text) => text !== null && text !== first,
        what,
      )
    }
    await counted("the counter of Swap A to hydrate")
    await page.evaluate(
      `document.querySelector("nav").insertAdjacentHTML("beforeend", '<a href="/still">To still</a>')`,
    )
    const documents = page.documents.length
    await page.click("To still")
    await page.waitFor(
      () => heading(page),
      (text) => text?.endsWith(" still") ?? false,
      "the swap to show the page without islands",
    )
    await page.evaluate("history.back()")
    await page.waitFor(
      () => heading(page),
      (text) => text === "Swap A",
      "Back to swap to Swap A",
    )
    await counted("the counter of Swap A to hydrate again")
    expect(page.documents.length).toBe(documents)
    expect(page.problems()).toEqual([])
  })

  browserTest("a kept island renders with the new page's props and keeps its state", target, async (page) => {
    const plays = await startedPlayer(page)
    await page.click("To D")
    await page.waitFor(
      () => heading(page),
      (text) => text === "Swap D",
      "the swap to show Swap D",
    )
    await page.waitFor(
      () => playButton(page),
      (text) => text === `Player D ${plays}`,
      "the kept player to show the new title and keep its count",
    )
    expect(
      await page.evaluate<boolean>(`window.__player === document.querySelector('hamur-island[persist="player"]')`),
    ).toBe(true)
    expect(page.problems()).toEqual([])
  })

  browserTest("with persistProps a kept island keeps the old props", target, async (page) => {
    const plays = await startedPlayer(page)
    await page.click("To E")
    await page.waitFor(
      () => heading(page),
      (text) => text === "Swap E",
      "the swap to show Swap E",
    )
    expect(
      await page.evaluate<boolean>(`window.__player === document.querySelector('hamur-island[persist="player"]')`),
    ).toBe(true)
    expect(await playButton(page)).toBe(`Player C ${plays}`)
    expect(page.problems()).toEqual([])
  })
})

browserDescribe("partial swaps on an html island page", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-html", "islands-html-partials")
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "islands-html-partials", origin: () => server!.origin, output: () => server?.output() ?? "" }

  browserTest(
    "a swap between pages with the same partials replaces only main; the sidebar node and its island stay",
    target,
    async (page) => {
      await page.gotoScriptFree("/partial-a")
      await page.waitFor(
        () =>
          page.evaluate<string | null>(
            `(() => { const button = document.getElementById("counter"); if (!button) return null; button.click(); return button.textContent; })()`,
          ),
        (text) => text !== null && text !== "Side 1",
        "the sidebar counter to hydrate",
      )
      const count = await page.evaluate<string>(`document.getElementById("counter").textContent`)
      await page.evaluate(
        `void (window.__sidebar = document.getElementById("sidebar"), window.__main = document.getElementById("main"), window.__style = document.head.appendChild(Object.assign(document.createElement("style"), { textContent: "#sidebar { outline: 0 }" })))`,
      )
      const documents = page.documents.length
      await countFetches(page)
      await page.click("To B")
      await page.waitFor(
        () => heading(page),
        (text) => text === "Partial B",
        "the swap to show Partial B",
      )
      expect(await page.evaluate<string>("location.pathname")).toBe("/partial-b")
      expect(page.documents.length).toBe(documents)
      expect(await page.evaluate<string[]>("window.__fetches")).toEqual([new URL("/partial-b", server!.origin).href])
      expect(
        await page.evaluate<boolean>(
          `window.__sidebar === document.getElementById("sidebar") && window.__sidebar.isConnected`,
        ),
      ).toBe(true)
      expect(
        await page.evaluate<boolean>(`window.__main !== document.getElementById("main") && !window.__main.isConnected`),
      ).toBe(true)
      expect(await page.evaluate<string>(`document.getElementById("counter").textContent`)).toBe(count)
      expect(await page.evaluate<string | null>(`document.activeElement?.localName ?? null`)).toBe("h1")
      expect(await page.evaluate<boolean>("window.__style.isConnected")).toBe(true)
      expect(page.problems()).toEqual([])
    },
  )
})

const pagerState = (page: Page, prefix: string) =>
  page.evaluate<string | null>(`document.getElementById("${prefix}-pager-state")?.textContent ?? null`)

/** Taps the pager until its state leaves `0/`, which only a hydrated island does; returns the taps. */
async function hydratePager(page: Page, prefix: string): Promise<string> {
  await page.waitFor(
    async () => {
      await page.evaluate(`document.getElementById("${prefix}-pager-tap")?.click()`)
      return pagerState(page, prefix)
    },
    (value) => value !== null && !value.startsWith("0/"),
    `the ${prefix} pager to hydrate`,
  )
  return (await pagerState(page, prefix))!.split("/")[0]!
}

/** An island whose link handler calls `preventDefault` keeps the URL and its own state, then a plain link of the same island still navigates. */
async function keepsHandledLink(page: Page, prefix: string): Promise<void> {
  const taps = await hydratePager(page, prefix)
  const entries = await page.evaluate<number>(`history.length`)
  await page.evaluate(`document.getElementById("${prefix}-pager-handled").click()`)
  await page.waitFor(
    () => pagerState(page, prefix),
    (value) => value === `${taps}/1`,
    "the handled link's handler to run",
  )
  await page.evaluate(`document.getElementById("${prefix}-pager-plain").click()`)
  await page.waitFor(
    () => page.evaluate<string>(`location.search`),
    (search) => search === "?y=1",
    "the plain link to navigate",
  )
  expect(await page.evaluate<number>(`history.length`)).toBe(entries + 1)
}

/** A fragment link inside an island scrolls and writes the hash, and the island keeps its nodes and state. */
async function keepsFragmentLink(page: Page, prefix: string): Promise<void> {
  const taps = await hydratePager(page, prefix)
  await page.evaluate(`document.getElementById("${prefix}-pager-state").__kept = true`)
  await page.evaluate(`document.getElementById("${prefix}-pager-fragment").click()`)
  await page.waitFor(
    () => page.evaluate<string>(`location.hash`),
    (hash) => hash === "#end",
    "the fragment link to write the hash",
  )
  await page.waitFor(
    () => page.scrollY(),
    (y) => y > 0,
    "the page to scroll to the fragment",
  )
  await page.evaluate(`new Promise((resolve) => setTimeout(resolve, 500))`)
  expect(await page.evaluate<boolean>(`document.getElementById("${prefix}-pager-state").__kept === true`)).toBe(true)
  expect(await pagerState(page, prefix)).toBe(`${taps}/0`)
}

browserDescribe("a link whose click handler prevents the default, inside an island", () => {
  let html: Awaited<ReturnType<typeof previewFixture>> | undefined
  let react: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    html = await previewFixture("islands-host-html", "islands-prevented-html")
    react = await previewFixture("islands-react-hosts", "islands-prevented-react", linkReactHostsKits)
  }, SERVER_TIMEOUT)
  afterAll(async () => {
    await html?.stop()
    await react?.stop()
  })

  browserTest(
    "on an html page a React island's handled link neither navigates nor remounts the island",
    { label: "islands-host-html", origin: () => html!.origin, output: () => html?.output() ?? "" },
    async (page) => {
      await page.goto("/prevented")
      await keepsHandledLink(page, "react")
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "on a React page a Preact island's handled link neither navigates nor remounts the island",
    { label: "islands-react-hosts", origin: () => react!.origin, output: () => react?.output() ?? "" },
    async (page) => {
      await page.goto("/prevented")
      await keepsHandledLink(page, "preact")
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "on an html page a fragment link inside a React island scrolls and keeps the island",
    { label: "islands-host-html", origin: () => html!.origin, output: () => html?.output() ?? "" },
    async (page) => {
      await page.goto("/prevented")
      await keepsFragmentLink(page, "react")
      expect(page.problems()).toEqual([])
    },
  )

  browserTest(
    "on a React page a fragment link inside a Preact island scrolls and keeps the island",
    { label: "islands-react-hosts", origin: () => react!.origin, output: () => react?.output() ?? "" },
    async (page) => {
      await page.goto("/prevented")
      await keepsFragmentLink(page, "preact")
      expect(page.problems()).toEqual([])
    },
  )
})
