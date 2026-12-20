import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

/** While `window.holdLoad` is set the `load` waits for `window.answerLoad()`, so the test decides when it answers. */
const LOAD = `const page = globalThis as { holdLoad?: boolean; answerLoad?: () => void; loadRuns?: number }
export const load = async () => {
  if (typeof document === "undefined") return { text: "server data" }
  page.loadRuns = (page.loadRuns ?? 0) + 1
  if (!page.holdLoad) return { text: "kept data" }
  await new Promise<void>((resolve) => (page.answerLoad = resolve))
  return { text: "new data" }
}
`

const pages: Record<string, Record<string, string>> = {
  html: {
    "app/pages/stale-nav.ts": `import { Link } from "@hamur/adapter-html"
export default function StaleNav(): string {
  return \`<main><h1>Stale nav</h1>\${Link({ to: "/stale-post", children: "Open post" })}</main>\`
}
`,
    "app/pages/stale-post.ts": `import { Link, useData } from "@hamur/adapter-html"
export default function StalePost(): string {
  return \`<main><h1>Stale post</h1><p>\${useData<{ text: string }>().text}</p>\${Link({ to: "/stale-nav", children: "Leave post" })}</main>\`
}
`,
  },
  react: {
    "app/pages/stale-nav.tsx": `import { Link } from "@hamur/adapter-react"
export default function StaleNav() {
  return <main><h1>Stale nav</h1><Link to="/stale-post">Open post</Link></main>
}
`,
    "app/pages/stale-post.tsx": `import { Link, useData } from "@hamur/adapter-react"
export default function StalePost() {
  return <main><h1>Stale post</h1><p>{useData<{ text: string }>().text}</p><Link to="/stale-nav">Leave post</Link></main>
}
`,
  },
}

browserDescribe("a second visit to a page with a load", () => {
  for (const [library, files] of Object.entries(pages))
    describe(`${library} · preview`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>>
      beforeAll(async () => {
        server = await previewChanged(library, "stale-reload", async (root) => {
          await Bun.write(join(root, "app/pages/stale-post.load.ts"), LOAD)
          for (const [path, text] of Object.entries(files)) await Bun.write(join(root, path), text)
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `stale-reload-${library}`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

      browserTest("shows the kept data before its load answers, then the new data", target, async (page) => {
        await page.goto("/stale-nav")
        await page.click("Open post")
        await page.waitForText("kept data")
        await page.click("Leave post")
        await page.waitForText("Stale nav")
        const runs = await page.evaluate<number>("(window.holdLoad = true, window.loadRuns)")
        await page.click("Open post")
        await page.waitForLines(["Stale post", "kept data"], ["new data"])
        await page.waitFor(
          () => page.evaluate<boolean>('typeof window.answerLoad === "function"'),
          Boolean,
          "the second run of the load",
        )
        expect((await page.text()).split("\n")).toContain("kept data")
        await page.evaluate("window.answerLoad()")
        await page.waitForLines(["Stale post", "new data"], ["kept data"])
        expect(await page.evaluate<number>("window.loadRuns")).toBe(runs + 1)
        expect(await page.path()).toBe("/stale-post")
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      })
    })
})
