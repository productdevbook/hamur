import { afterAll, beforeAll, describe, expect } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const CARD = "prefetch-lazy-card-marker"
const TARGET = "prefetch-target-marker"

const cardModule = `export const card = "${CARD}";\n`
const targetLoad = `export const load = async () => ({ ${TARGET.replace(/-/g, "_")}: true });\n`

const pages: Record<string, Record<string, string>> = {
  html: {
    "app/pages/prefetch-lazy.ts": `if (typeof document !== "undefined") (window as unknown as { __card: () => Promise<unknown> }).__card = () => import("../utils/prefetch-card.ts");
export default function PrefetchLazy(): string {
  return "<main><h1>Prefetch lazy</h1><p>Lazy ready</p></main>";
}
`,
    "app/pages/prefetch-router.ts": `import { useRouter } from "@hamur/adapter-html";
export default function PrefetchRouter(): string {
  if (typeof window !== "undefined") (window as unknown as { __router: unknown }).__router = useRouter();
  return "<main><h1>Prefetch router</h1><p>Router ready</p></main>";
}
`,
    "app/pages/prefetch-target.ts": `export default function PrefetchTarget(): string {
  return "<main><h1>Prefetch target</h1><p>${TARGET}</p></main>";
}
`,
  },
  react: {
    "app/pages/prefetch-lazy.tsx": `if (typeof document !== "undefined") (window as unknown as { __card: () => Promise<unknown> }).__card = () => import("../utils/prefetch-card.ts");
export default function PrefetchLazy() {
  return (<main><h1>Prefetch lazy</h1><p>Lazy ready</p></main>);
}
`,
    "app/pages/prefetch-router.tsx": `import { useRouter } from "@hamur/adapter-react";
export default function PrefetchRouter() {
  const router = useRouter();
  if (typeof window !== "undefined") (window as unknown as { __router: unknown }).__router = router;
  return (<main><h1>Prefetch router</h1><p>Router ready</p></main>);
}
`,
    "app/pages/prefetch-target.tsx": `export default function PrefetchTarget() {
  return (<main><h1>Prefetch target</h1><p>${TARGET}</p></main>);
}
`,
  },
}

browserDescribe("chunk graph prefetch and prefetch with data: false", () => {
  for (const [library, files] of Object.entries(pages)) {
    describe(`${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>>
      beforeAll(async () => {
        server = await previewChanged(library, "c569", async (root) => {
          await Bun.write(join(root, "app/utils/prefetch-card.ts"), cardModule)
          await Bun.write(join(root, "app/pages/prefetch-target.load.ts"), targetLoad)
          for (const [path, text] of Object.entries(files)) await Bun.write(join(root, path), text)
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `c569-${library}`, origin: () => server.origin, output: () => server?.output() ?? "" }

      const chunkOf = async (marker: string) => {
        const dir = join(server.root, ".output/public/_hamur")
        for (const file of await readdir(dir)) {
          if (file.endsWith(".js") && (await Bun.file(join(dir, file)).text()).includes(marker))
            return `/_hamur/${file}`
        }
        throw new Error(`no client chunk holds ${marker}`)
      }
      const requested = (page: Page) =>
        page.evaluate<string[]>(`performance.getEntriesByType("resource").map((entry) => new URL(entry.name).pathname)`)
      const prefetchLinks = (page: Page) =>
        page.evaluate<string[]>(
          `[...document.querySelectorAll('link[rel="prefetch"]')].map((link) => new URL(link.href).pathname)`,
        )

      browserTest(
        "a page with a lazily imported module prefetches its chunk once the browser is idle, without running the import",
        target,
        async (page) => {
          const card = await chunkOf(CARD)
          await page.goto("/prefetch-lazy")
          await page.waitForText("Lazy ready")
          await page.waitFor(
            () => prefetchLinks(page),
            (links) => links.includes(card),
            `a prefetch link for ${card}`,
          )
          expect((await prefetchLinks(page)).filter((href) => href === card)).toHaveLength(1)
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "useRouter().prefetch('/prefetch-target', { data: false }) loads the page chunk and makes no data request",
        target,
        async (page) => {
          const chunk = await chunkOf(TARGET)
          await page.goto("/prefetch-lazy")
          await page.waitForText("Lazy ready")
          await page.evaluate(
            `(() => { const link = document.createElement("a"); link.href = "/prefetch-router"; document.body.append(link); link.click(); link.remove(); })()`,
          )
          await page.waitForText("Router ready")
          await page.waitFor(
            () => page.evaluate<boolean>(`typeof window.__router === "object"`),
            (ready) => ready,
            "the router handle",
          )
          expect(await requested(page)).not.toContain(chunk)
          const before = page.requests.length
          const result = await page.evaluate<{ type: string }>(
            `window.__router.prefetch("/prefetch-target", { data: false })`,
          )
          expect(result.type).toBe("chunks")
          await page.waitFor(
            () => requested(page),
            (paths) => paths.includes(chunk),
            `a request for ${chunk}`,
          )
          expect(
            page.requests.slice(before).filter((url) => url.includes("/_hamur/data") || url.includes("/_hamur/fn/")),
          ).toEqual([])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})

const aheadPage = (name: string) => `import { useData } from "@hamur/adapter-react";
export const meta = { layout: "ahead" };
export default function Ahead() {
  return <h1>{"ahead ${name} " + useData<{ n: number }>().n}</h1>;
}
`

browserDescribe("links ahead of the click", () => {
  let server: Awaited<ReturnType<typeof previewChanged>>
  beforeAll(async () => {
    server = await previewChanged("react", "ahead", async (root) => {
      await editFile(root, "hamur.config.ts", (source) =>
        source.replace(
          "routeRules: {",
          'routeRules: {\n    "/ahead-one": { prerender: true },\n    "/ahead-two": { prerender: true },',
        ),
      )
      await Bun.write(
        join(root, "app/layouts/ahead.tsx"),
        `import { Link, useData } from "@hamur/adapter-react";
export default function AheadLayout({ children }) {
  return <><p id="items">{useData<{ items: number }>().items}</p><nav><Link to="/ahead-one">to one</Link> <Link to="/ahead-two">to two</Link></nav>{children}</>;
}
`,
      )
      await Bun.write(join(root, "app/layouts/ahead.load.ts"), `export const load = () => ({ items: 3 });\n`)
      for (const [name, n] of [
        ["one", 1],
        ["two", 2],
      ] as const) {
        await Bun.write(join(root, `app/pages/ahead-${name}.tsx`), aheadPage(name))
        await Bun.write(join(root, `app/pages/ahead-${name}.load.ts`), `export const load = () => ({ n: ${n} });\n`)
      }
      await Bun.write(
        join(root, "app/pages/paged.tsx"),
        `import { useState } from "react";
import { Link } from "@hamur/adapter-react";
export default function Paged() {
  const [next, setNext] = useState(false);
  return <main><h1>Paged</h1><button onClick={() => setNext(true)}>Turn</button><Link to={next ? "/ahead-two" : "/ahead-one"}>Next page</Link></main>;
}
`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "ahead-react", origin: () => server.origin, output: () => server?.output() ?? "" }

  browserTest("a visible link whose href changes prefetches the new page", target, async (page) => {
    const files = async () =>
      page.requests.map((url) => new URL(url).pathname).filter((path) => /ahead-.*json$/.test(path))
    await page.goto("/paged")
    await page.waitFor(files, (paths) => paths.includes("/ahead-one/_payload.json"), "the payload file of /ahead-one")
    expect(await files()).not.toContain("/ahead-two/_payload.json")
    await page.click("Turn")
    await page.waitFor(files, (paths) => paths.includes("/ahead-two/_payload.json"), "the payload file of /ahead-two")
    expect(page.documents).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })

  browserTest("a click on a link that was visible while the page was idle sends no request", target, async (page) => {
    await page.goto("/ahead-one")
    await page.waitForText("ahead one 1")
    await page.waitFor(
      async () => page.requests.some((url) => new URL(url).pathname === "/ahead-two/_payload.json"),
      Boolean,
      "the payload file of /ahead-two, fetched while idle",
    )
    await page.evaluate(`new Promise((resolve) => requestIdleCallback(() => setTimeout(resolve, 50)))`)
    const before = page.requests.length
    await page.click("to two")
    await page.waitForText("ahead two 2")
    expect(page.requests.slice(before)).toEqual([])
    expect(page.documents).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })
})
