import { afterAll, beforeAll, expect } from "bun:test"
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

const FILES: Record<string, string> = {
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

    if (bundle === "split")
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
