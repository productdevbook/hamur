import { beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const MARK = "data-styled-mark"
const DOCUMENT = '["root", {}, ["styled", {}, "Styled text"]]'

const FILES: Record<string, string> = {
  "app/components/content/styled.css": ".styled { padding-left: 13px }\n",
  "app/components/content/Styled.tsx": `import type { ReactNode } from "react"
import "./styled.css"

export default function Styled({ children }: { children?: ReactNode }) {
  return (
    <b className="styled" ${MARK}="">
      {children}
    </b>
  )
}
`,
  "app/pages/styled-static.tsx": `import { Link } from "@hamur/adapter-react"
import Styled from "../components/content/Styled.tsx"

export default function Page() {
  return (
    <main>
      <h1>Static</h1>
      <Styled>Static text</Styled>
      <Link to="/styled-document">To document</Link>
    </main>
  )
}
`,
  "app/pages/styled-document.tsx": `import { MarkdownRenderer } from "@hamur/adapter-react/markdown"

export default function Page() {
  return (
    <main>
      <h1>Document</h1>
      <MarkdownRenderer value={${DOCUMENT}} />
    </main>
  )
}
`,
  "app/islands/Viewer.tsx": `import { useState } from "react"
import { MarkdownRenderer } from "@hamur/adapter-react/markdown"

export default function Viewer({ open }: { open: boolean }) {
  const [shown, setShown] = useState(open)
  return (
    <section>
      <button type="button" id="viewer" onClick={() => setShown(true)}>
        {shown ? "Shown" : "Show"}
      </button>
      <MarkdownRenderer value={shown ? ${DOCUMENT} : ["root", {}]} />
    </section>
  )
}
`,
  "app/pages/viewer-open.tsx": viewerPage("Open", "/viewer-closed", true),
  "app/pages/viewer-closed.tsx": viewerPage("Closed", "/viewer-open", false),
  "app/pages/viewer-other.tsx": viewerPage("Other", "/viewer-closed", true),
  "app/layouts/laid.css": ".laid { color: rgb(1, 2, 3) }\n",
  "app/layouts/laid.tsx": `import type { ReactNode } from "react"
import "./laid.css"

export default function Laid({ children }: { children?: ReactNode }) {
  return <div className="laid">{children}</div>
}
`,
  "app/pages/viewer-laid.tsx": `import { Island } from "@hamur/adapter-react"
import { MarkdownRenderer } from "@hamur/adapter-react/markdown"
import Counter from "../islands/Counter.tsx"

export const meta = { hydrate: "islands", layout: "laid" }

export default function Page() {
  return (
    <main>
      <h1>Laid</h1>
      <nav data-hamur-swap="">
        <a href="/viewer-none">Back</a>
      </nav>
      <MarkdownRenderer value={${DOCUMENT}} />
      <Island component={Counter} props={{ start: 0 }} on="load" />
    </main>
  )
}
`,
  "app/pages/viewer-none.tsx": `import { Island } from "@hamur/adapter-react"
import Counter from "../islands/Counter.tsx"

export const meta = { hydrate: "islands" }

export default function Page() {
  return (
    <main>
      <h1>None</h1>
      <nav data-hamur-swap="">
        <a href="/viewer-open">Open viewer</a> <a href="/viewer-closed">Closed viewer</a>{" "}
        <a href="/viewer-other">Other viewer</a> <a href="/viewer-laid">Laid viewer</a>
      </nav>
      <Island component={Counter} props={{ start: 0 }} on="load" />
    </main>
  )
}
`,
}

function viewerPage(title: string, next: string, open: boolean): string {
  return `import { Island } from "@hamur/adapter-react"
import Counter from "../islands/Counter.tsx"
import Viewer from "../islands/Viewer.tsx"

export const meta = { hydrate: "islands" }

export default function Page() {
  return (
    <main>
      <h1>${title}</h1>
      <nav data-hamur-swap="">
        <a href="${next}">Swap</a>
      </nav>
      <Island component={Viewer} props={{ open: ${open} }} on="load" />
      <div style={{ height: "3000px" }} />
      <Island component={Counter} props={{ start: 0 }} on="visible" />
    </main>
  )
}
`
}

const padding = (page: Page) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const element = document.querySelector(".styled"); return element && getComputedStyle(element).paddingLeft })()`,
      ),
    (value) => value !== null,
    "the component",
  )

const heading = (page: Page, text: string) =>
  page.waitFor(
    () => page.evaluate<string | null>(`document.querySelector("h1")?.textContent ?? null`),
    (value) => value === text,
    `the heading "${text}"`,
  )

/** Clicks the button until its island answers, as it may hydrate after the first click. */
const press = (page: Page, id: string, done: string) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById("${id}"); button?.scrollIntoView({ block: "center" }); button?.click(); return button?.textContent ?? null })()`,
      ),
    (value) => value !== null && new RegExp(done).test(value),
    `#${id} to read ${done}`,
    15_000,
  )

browserDescribe("the stylesheet and the chunk of a document's component", () => {
  let server: Awaited<ReturnType<typeof previewChanged>>
  const target = {
    label: "react-document-component-assets",
    origin: () => server.origin,
    output: () => server.output(),
  }
  beforeAll(async () => {
    server = await previewChanged("react", "document-component-assets", async (root) => {
      for (const [file, source] of Object.entries(FILES)) await Bun.write(join(root, file), source)
    })
  }, SERVER_TIMEOUT)

  browserTest(
    "a navigation from a page that has the stylesheet as its own keeps it for the next page's document",
    target,
    async (page) => {
      await page.goto("/styled-static")
      await page.click("To document")
      await heading(page, "Document")
      expect(await padding(page)).toBe("13px")
      await page.settle()
      expect(await padding(page)).toBe("13px")
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )

  browserTest("a swap keeps the stylesheet for a document an island renders later", target, async (page) => {
    await page.gotoScriptFree("/viewer-open")
    expect(await padding(page)).toBe("13px")
    await press(page, "k70-counter", "K70 counter [1-9]")
    await page.click("Swap")
    await heading(page, "Closed")
    await press(page, "viewer", "Shown")
    expect(await padding(page)).toBe("13px")
    expect(page.documents).toHaveLength(1)
    expect(page.problems()).toEqual([])
  })

  /** `/viewer-none` with a swap to `/viewer-open` under way, whose component stylesheet is held back. */
  const halfSwapped = async (page: Page) => {
    const manifest = (await Bun.file(join(server.root, ".output/server/manifest.json")).json()) as {
      documentComponents: Record<string, { css: string[] }>
    }
    const url = manifest.documentComponents.styled!.css[0]!
    const requests = await page.holdRequests(url)
    await page.gotoScriptFree("/viewer-none")
    await press(page, "k70-counter", "K70 counter [1-9]")
    await page.click("Open viewer")
    await page.waitFor(
      async () => requests.held(),
      (held) => held > 0,
      "the component's stylesheet to be requested",
    )
    return { ...requests, url }
  }

  browserTest(
    "a swap another one replaced leaves no component stylesheet on the page that shows",
    target,
    async (page) => {
      const { url, release } = await halfSwapped(page)
      await page.click("Closed viewer")
      await heading(page, "Closed")
      expect(await page.evaluate<number>(`document.querySelectorAll('link[href$="${url}"]').length`)).toBe(0)
      await release()
      expect(page.documents).toHaveLength(1)
    },
  )

  browserTest("a swap waits for a component stylesheet the swap it replaced had asked for", target, async (page) => {
    const { release } = await halfSwapped(page)
    await page.click("Other viewer")
    // real clock: nothing tells that a swap keeps waiting, so the page gets time to show too early.
    await Bun.sleep(500)
    expect(await page.evaluate<string>(`document.querySelector("h1").textContent`)).toBe("None")
    await release()
    await heading(page, "Other")
    expect(await padding(page)).toBe("13px")
    expect(page.documents).toHaveLength(1)
  })

  browserTest("a swap back to a page gives its stylesheets the order its document has", target, async (page) => {
    const sheets = () =>
      page.evaluate<string[]>(
        `[...document.head.querySelectorAll('link[rel="stylesheet"]')].map((link) => new URL(link.href).pathname)`,
      )
    await page.gotoScriptFree("/viewer-laid")
    await press(page, "k70-counter", "K70 counter [1-9]")
    const loaded = await sheets()
    expect(loaded.length).toBeGreaterThan(1)
    await page.click("Back")
    await heading(page, "None")
    await page.click("Laid viewer")
    await heading(page, "Laid")
    expect(await sheets()).toEqual(loaded)
    expect(page.documents).toHaveLength(1)
  })

  browserTest(
    "a component chunk that fails stops no island without a document, before and after a swap",
    target,
    async (page) => {
      const manifest = (await Bun.file(join(server.root, ".output/server/manifest.json")).json()) as {
        documentComponents: Record<string, { js: string[] }>
      }
      await page.failRequests(manifest.documentComponents.styled!.js[0]!)
      await page.gotoScriptFree("/viewer-open")
      await press(page, "k70-counter", "K70 counter [1-9]")
      await page.click("Swap")
      await heading(page, "Closed")
      await press(page, "k70-counter", "K70 counter [1-9]")
      expect(page.documents).toHaveLength(1)
    },
  )
})
