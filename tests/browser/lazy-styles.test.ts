import { afterAll, beforeAll, expect } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

/** Two rules of one specificity on one element: the later one wins. */
const rule = (name: string, color: number) => `.${name} {\n  color: rgb(${color}, 0, 0);\n}\n`
const BUTTON = 1
const PAGE = 2
const DIALOG = 3
const DRAWER = 4

const lazyPart = (name: string) => `import Button from "./Button.tsx"
import "./${name}.css"

export default function Part() {
  return <Button id="${name}" className="${name}" />
}
`

const page = (title: string, { imports = "", body = "" } = {}) => `import { lazy, Suspense, useState } from "react"
import { Link } from "@hamur/adapter-react"
${imports}
const Dialog = lazy(() => import("../parts/Dialog.tsx"))
const Drawer = lazy(() => import("../parts/Drawer.tsx"))

export default function Page() {
  const [open, setOpen] = useState("")
  return (
    <main>
      <h1>${title}</h1>
      <nav>
        <Link to="/other">Other</Link>
        <Link to="/reaches">Reaches</Link>
      </nav>
      <button type="button" id="open-dialog" onClick={() => setOpen((now) => \`\${now} dialog\`)} />
      <button type="button" id="open-drawer" onClick={() => setOpen((now) => \`\${now} drawer\`)} />
      ${body}
      <Suspense fallback={<p>Loading</p>}>
        {open.includes("dialog") && <Dialog />}
        {open.includes("drawer") && <Drawer />}
      </Suspense>
    </main>
  )
}
`
const OWN_BUTTON = {
  imports: 'import Button from "../parts/Button.tsx"\nimport "../parts/page.css"\n',
  body: '<Button id="own" className="page" />',
}

const card = (color: number, name = "card") => `.${name} {\n  color: rgb(${color}, 0, 0);\n}\n`
const part = (id: string, name: string, css = id) => `import "./${css}.css"

export default function Part() {
  return (
    <p id="${id}" className="${name}">
      ${id}
    </p>
  )
}
`
/** A page or a layout around `body` that opens each of `parts` with a button. */
const opening = (
  parts: Record<string, string>,
  { imports = "", body = "", title = "", children = "" } = {},
) => `import { lazy, Suspense, useState } from "react"
import { Link } from "@hamur/adapter-react"
${imports}
${Object.entries(parts)
  .map(([id, file]) => `const Part_${id} = lazy(() => import("../parts/${file}.tsx"))`)
  .join("\n")}

export default function Opening(${children && "{ children }: { children: React.ReactNode }"}) {
  const [open, setOpen] = useState("")
  return (
    <main>
      ${title && `<h1>${title}</h1>`}
      <Link to="/other">Other</Link>
      ${Object.keys(parts)
        .map((id) => `<button type="button" id="open-${id}" onClick={() => setOpen((now) => now + " ${id}")} />`)
        .join("\n      ")}
      <Suspense fallback={<i>Loading</i>}>
        ${Object.keys(parts)
          .map((id) => `{open.includes("${id}") && <Part_${id} />}`)
          .join("\n        ")}
      </Suspense>
      ${body}${children && "{children}"}
    </main>
  )
}
`

const lazyShared = (shared: string) => `import { lazy, Suspense } from "react"
${shared}

export default function Lazy() {
  return (
    <main>
      <h1>Lazy</h1>
      <Suspense>
        <Shared />
      </Suspense>
    </main>
  )
}
`

/** Each has rules of one specificity for one element, in files whose order a stylesheet of the whole page gives. */
const ORDER: Record<string, string> = {
  "app/parts/notice.css": card(20),
  "app/parts/Notice.tsx": part("notice", "card"),
  "app/parts/framed.css": card(21),
  "app/layouts/framed.tsx": opening({ notice: "Notice" }, { children: "yes" }),
  "app/pages/framed.tsx": `import { Link } from "@hamur/adapter-react"
import "../parts/framed.css"

export const meta = { layout: "framed" }

export default function Framed() {
  return (
    <>
      <h1>Framed</h1>
      <Link to="/framed-again">Again</Link>
      <p id="framed" className="card">
        framed
      </p>
    </>
  )
}
`,
  "app/parts/again.css": card(27),
  "app/pages/framed-again.tsx": opening(
    { notice: "Notice" },
    {
      imports: 'import "../parts/again.css"\n\nexport const meta = { layout: "framed" }',
      title: "Again",
      body: '<p id="again" className="card">again</p>',
    },
  ).replaceAll("open-notice", "open-own"),
  "app/parts/deep.css": card(22),
  "app/parts/Deep.tsx": part("deep", "card"),
  "app/parts/deeper.css": card(23),
  "app/parts/Outer.tsx": `import { lazy, Suspense, useState } from "react"
const Deep = lazy(() => import("./Deep.tsx"))

export default function Outer() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" id="open-deep" onClick={() => setOpen(true)} />
      <Suspense>{open && <Deep />}</Suspense>
    </>
  )
}
`,
  "app/pages/nested.tsx": `import Outer from "../parts/Outer.tsx"
import "../parts/deeper.css"

export default function Nested() {
  return (
    <main>
      <h1>Nested</h1>
      <Outer />
    </main>
  )
}
`,
  "app/parts/first.css": card(24, "panel"),
  "app/parts/second.css": card(25, "panel"),
  "app/parts/First.tsx": part("first", "panel"),
  "app/parts/Second.tsx": part("second", "panel"),
  "app/pages/panels.tsx": opening({ first: "First", second: "Second" }, { title: "Panels" }),
  "app/parts/shared.css": card(26, "shared"),
  "app/parts/Shared.tsx": part("shared", "shared"),
  "app/pages/shared-static.tsx": `import { Link } from "@hamur/adapter-react"
import "../parts/framed.css"
import Shared from "../parts/Shared.tsx"

export default function Static() {
  return (
    <main>
      <h1>Static</h1>
      <Link to="/shared-early" prefetch={false}>Early</Link>
      <Link to="/shared-late" prefetch={false}>Late</Link>
      <Shared />
    </main>
  )
}
`,
  "app/pages/shared-early.tsx": lazyShared(
    'const loading = import("../parts/Shared.tsx")\nconst Shared = lazy(() => loading)',
  ),
  "app/layouts/slow.tsx": `await new Promise((done) => setTimeout(done, 300))

export default function Slow({ children }: { children: React.ReactNode }) {
  return children
}
`,
  // Its import() runs once the navigation asked for its stylesheets, while the page before still holds the part's.
  "app/pages/shared-late.tsx": lazyShared(`export const meta = { layout: "slow" }
const loading = new Promise((done) => setTimeout(done, 100)).then(() => import("../parts/Shared.tsx"))
const Shared = lazy(() => loading)`),
}

const FILES: Record<string, string> = {
  ...ORDER,
  "app/parts/button.css": rule("button", BUTTON),
  "app/parts/page.css": rule("page", PAGE),
  "app/parts/dialog.css": rule("dialog", DIALOG),
  "app/parts/drawer.css": rule("drawer", DRAWER),
  "app/parts/Button.tsx": `import "./button.css"

export default function Button({ id, className }: { id: string; className: string }) {
  return (
    <p id={id} className={\`button \${className}\`}>
      {id}
    </p>
  )
}
`,
  "app/parts/Dialog.tsx": lazyPart("dialog"),
  "app/parts/Drawer.tsx": lazyPart("drawer"),
  "app/pages/with-button.tsx": page("With", OWN_BUTTON),
  "app/pages/without-button.tsx": page("Without"),
  "app/pages/reaches.tsx": page("Reaches", OWN_BUTTON),
  "app/pages/other.tsx": `${OWN_BUTTON.imports}import { Link } from "@hamur/adapter-react"

export default function Page() {
  return (
    <main>
      <h1>Other</h1>
      <Link to="/without-button">Without</Link>
      ${OWN_BUTTON.body}
    </main>
  )
}
`,
  "app/pages/rendered.tsx": page("Rendered", {
    ...OWN_BUTTON,
    body: `${OWN_BUTTON.body}<Suspense><Dialog /></Suspense>`,
  }),
}

const red = (page: Page, id: string) =>
  page.evaluate<number>(
    `Number(/\\d+/.exec(getComputedStyle(document.getElementById(${JSON.stringify(id)}) ?? document.body).color)[0])`,
  )
const sheets = (page: Page) =>
  page.evaluate<string[]>(
    `[...document.querySelectorAll("[data-hamur-css]")].map((sheet) => [...(sheet.sheet?.cssRules ?? [])].map((rule) => rule.selectorText).join(""))`,
  )

/** The color of each part at the moment it is in the document, so one shown before its stylesheet loaded is seen. */
const WATCH = `void (window.__seen = {}, new MutationObserver(() => {
  for (const id of ["dialog", "drawer", "own"]) {
    const element = document.getElementById(id)
    if (element && !element.dataset.seen) {
      element.dataset.seen = "1"
      ;(window.__seen[id] ??= []).push(Number(/\\d+/.exec(getComputedStyle(element).color)[0]))
    }
  }
}).observe(document.body, { childList: true, subtree: true }))`
const seen = (page: Page) => page.evaluate<Record<string, number[]>>("window.__seen")

/** The URL path of the smallest built stylesheet with `selector`, the part's own. */
async function sheetWith(root: string, selector: string): Promise<string> {
  const dir = join(root, ".output/public")
  const found: Array<{ name: string; size: number }> = []
  for (const name of await readdir(dir, { recursive: true }))
    if (name.endsWith(".css")) {
      const text = await Bun.file(join(dir, name)).text()
      if (text.includes(selector)) found.push({ name, size: text.length })
    }
  return `/${found.toSorted((a, b) => a.size - b.size)[0]!.name}`
}

async function open(page: Page, part: string): Promise<void> {
  await page.evaluate(`void document.getElementById("open-${part}").click()`)
  await page.waitFor(
    () => page.evaluate<boolean>(`document.getElementById("${part}") !== null`),
    (shown) => shown,
    `the ${part}`,
  )
}

async function follow(page: Page, href: string, title: string): Promise<void> {
  await page.evaluate(`void document.querySelector('a[href="${href}"]').click()`)
  await page.waitFor(
    () => page.evaluate<string>(`document.querySelector("h1").textContent`),
    (text) => text === title,
    `the page ${title}`,
  )
  await Bun.sleep(300)
}

for (const bundle of ["split", "single"] as const)
  browserDescribe(`the CSS of what a page loads with import() · ${bundle}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    beforeAll(async () => {
      server = await previewFixture("basic-react", `lazy-styles-${bundle}`, async (root) => {
        for (const [file, source] of Object.entries(FILES)) await Bun.write(join(root, file), source)
        if (bundle === "single")
          await Bun.write(
            join(root, "hamur.config.ts"),
            'import { defineConfig } from "hamur"\n\nexport default defineConfig(() => ({ framework: "react", build: { clientBundle: "single" } }))\n',
          )
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: `lazy-styles-${bundle}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest(
      "the overrides of the page and of the part both win over the component they share",
      target,
      async (page) => {
        await page.goto("/with-button")
        await page.evaluate(WATCH)
        await open(page, "dialog")
        await open(page, "drawer")
        expect([await red(page, "own"), await red(page, "dialog"), await red(page, "drawer")]).toEqual([
          PAGE,
          DIALOG,
          DRAWER,
        ])
        expect(await seen(page)).toMatchObject({ dialog: [DIALOG], drawer: [DRAWER] })
        expect(page.problems()).toEqual([])
      },
    )

    browserTest("two parts that share a component the page has not keep their overrides", target, async (page) => {
      await page.goto("/without-button")
      await page.evaluate(WATCH)
      await open(page, "dialog")
      await open(page, "drawer")
      expect([await red(page, "dialog"), await red(page, "drawer")]).toEqual([DIALOG, DRAWER])
      expect(await seen(page)).toMatchObject({ dialog: [DIALOG], drawer: [DRAWER] })
    })

    browserTest("a part the server rendered has its styles in the document", target, async (page) => {
      await page.goto("/rendered")
      expect([await red(page, "own"), await red(page, "dialog")]).toEqual([PAGE, DIALOG])
      const html = await (await fetch(new URL("/rendered", server!.origin))).text()
      expect(html).toContain('id="dialog"')
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "a page that cannot reach the part keeps its own overrides, and one that can has the part's too",
      target,
      async (page) => {
        await page.goto("/without-button")
        await open(page, "dialog")
        await page.evaluate(WATCH)
        await follow(page, "/other", "Other")
        expect(await red(page, "own")).toBe(PAGE)
        if (bundle === "split") expect((await sheets(page)).join("")).not.toContain(".dialog")
        await follow(page, "/without-button", "Without")
        await open(page, "dialog")
        expect(await red(page, "dialog")).toBe(DIALOG)
        await follow(page, "/reaches", "Reaches")
        await open(page, "dialog")
        expect([await red(page, "own"), await red(page, "dialog")]).toEqual([PAGE, DIALOG])
        const { own, dialog } = await seen(page)
        expect([...new Set(own)]).toEqual([PAGE])
        expect([...new Set(dialog)]).toEqual([DIALOG])
        expect(page.problems()).toEqual([])
      },
    )

    // One bundle has one stylesheet for the whole app, in an order of its own.
    if (bundle === "single") return

    browserTest("a rule of the page wins over one of what its layout loads with import()", target, async (page) => {
      await page.goto("/framed")
      await open(page, "notice")
      expect([await red(page, "framed"), await red(page, "notice")]).toEqual([21, 21])
    })

    browserTest("a stylesheet has the place a direct load gives it also after a navigation", target, async (page) => {
      await page.goto("/framed-again")
      await open(page, "notice")
      const direct = await red(page, "again")
      expect(direct).toBe(20)
      await page.goto("/framed")
      await open(page, "notice")
      await follow(page, "/framed-again", "Again")
      expect(await red(page, "again")).toBe(direct)
      expect((await sheets(page)).filter((text) => text === ".card")).toHaveLength(2)
    })

    browserTest(
      "a stylesheet a page imports behind a module with an import() wins over what that loads",
      target,
      async (page) => {
        await page.goto("/nested")
        await open(page, "deep")
        expect(await red(page, "deep")).toBe(23)
      },
    )

    browserTest(
      "two parts with a rule for one class have the page's order, whichever is loaded first",
      target,
      async (page) => {
        for (const order of [
          ["first", "second"],
          ["second", "first"],
        ]) {
          await page.goto("/panels")
          for (const id of order) await open(page, id)
          expect([await red(page, "first"), await red(page, "second")], order.join()).toEqual([25, 25])
        }
      },
    )

    for (const next of ["early", "late"])
      browserTest(
        `a component one page imports and the next loads with import() keeps its styles through the navigation: ${next}`,
        target,
        async (page) => {
          await page.goto("/shared-static")
          await page.evaluate(`void (window.__colors = new Set(), new MutationObserver(() => {
            const element = document.getElementById("shared")
            if (element) window.__colors.add(getComputedStyle(element).color)
          }).observe(document, { childList: true, subtree: true }))`)
          const held = await page.holdRequests(await sheetWith(server!.root, ".shared"))
          await page.evaluate(`void document.querySelector('a[href="/shared-${next}"]').click()`)
          await Bun.sleep(700)
          await held.release()
          await page.waitFor(
            () =>
              page.evaluate<string>(`document.querySelector("h1").textContent + document.getElementById("shared")?.id`),
            (text) => text === "Lazyshared",
            "the page Lazy with the part",
          )
          await Bun.sleep(300)
          expect(await page.evaluate<string[]>("[...window.__colors]")).toEqual(["rgb(26, 0, 0)"])
          expect(held.held()).toBe(1)
        },
      )

    browserTest(
      "a part whose stylesheet a navigation removed while it loaded still opens, with its styles",
      target,
      async (page) => {
        await page.goto("/without-button")
        await page.evaluate(WATCH)
        const held = await page.holdRequests(await sheetWith(server!.root, ".dialog"))
        await page.evaluate(`void document.getElementById("open-dialog").click()`)
        await page.waitFor(
          async () => held.held(),
          (count) => count > 0,
          "the stylesheet's request",
        )
        await follow(page, "/other", "Other")
        await held.release()
        await follow(page, "/without-button", "Without")
        await open(page, "dialog")
        expect(await seen(page)).toMatchObject({ dialog: [DIALOG] })
      },
    )

    browserTest(
      "a page links the part's CSS only when the part is loaded, and what it holds itself never twice",
      target,
      async (page) => {
        await page.goto("/with-button")
        expect((await sheets(page)).join("")).not.toContain(".dialog")
        await open(page, "dialog")
        expect((await sheets(page)).filter((text) => /button|page|dialog/.test(text))).toEqual([
          ".button.page",
          ".dialog",
        ])
      },
    )
  })
