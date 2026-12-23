import { afterAll, beforeAll, expect } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const island = (name: string) => `<script setup lang="ts">
import "../${name}.css"
</script>

<template><p id="${name}" class="${name}">${name}</p></template>
`
const outlined = (name: string) => `.${name} {\n  outline: 3px solid rgb(1, 2, 3);\n}\n`
const page = (title: string, imports = "", body = "") => `${imports}export default function Page() {
  return (
    <main>
      <h1>${title}</h1>
      ${body}
    </main>
  )
}
`

const outline = (page: Page, name: string) =>
  page.evaluate<string>(`getComputedStyle(document.getElementById(${JSON.stringify(name)})).outlineColor`)

async function follow(page: Page, href: string, title: string): Promise<void> {
  await page.evaluate(`void document.querySelector('a[href="${href}"]').click()`)
  await page.waitFor(
    () => page.evaluate<string>(`document.querySelector("h1").textContent`),
    (text) => text === title,
    `the page ${title}`,
  )
}

browserDescribe("an island's styles after a client navigation away from a page that holds them", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("islands-react-hosts", "island-styles-navigation", async (root) => {
      await mkdir(join(root, "node_modules/@acme"), { recursive: true })
      for (const kit of ["solid-kit", "multi-kit"])
        await symlink(join(root, "packages", kit), join(root, "node_modules/@acme", kit))
      const styles = 'import "../islands/kept.css"\nimport "../islands/fresh.css"\n'
      const files: Record<string, string> = {
        "app/islands/kept.css": outlined("kept"),
        "app/islands/fresh.css": outlined("fresh"),
        "app/islands/vue/Kept.vue": island("kept"),
        "app/islands/vue/Fresh.vue": island("fresh"),
        "app/layouts/default.tsx": `import { Island, Link } from "@hamur/adapter-react"
import type { ReactNode } from "react"
import Kept from "#app/islands/vue/Kept"

export default function Layout({ children }: { children?: ReactNode }) {
  return (
    <>
      <Link to="/after">After</Link>
      <Island component={Kept} on="load" />
      {children}
    </>
  )
}
`,
        "app/pages/same.tsx": page("Same", 'import "../islands/kept.css"\n'),
        "app/pages/same-fresh.tsx": page("Same fresh", 'import "../islands/fresh.css"\n'),
        "app/pages/more.css": "h1 {\n  color: rgb(4, 5, 6);\n}\n",
        "app/pages/more.tsx": page("More", `${styles}import "./more.css"\n`),
        "app/pages/after.tsx": page(
          "After",
          'import { Island } from "@hamur/adapter-react"\nimport Fresh from "#app/islands/vue/Fresh"\n\n',
          '<Island component={Fresh} on="load" />',
        ),
      }
      for (const [file, source] of Object.entries(files)) await Bun.write(join(root, file), source)
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = {
    label: "island-styles-navigation",
    origin: () => server!.origin,
    output: () => server?.output() ?? "",
  }

  for (const [path, held] of [
    ["/same", "whose sheet is the layout island's own file"],
    ["/same-fresh", "whose sheet is the next page's island's own file"],
    ["/more", "whose sheet has the rules of both and its own"],
  ] as const)
    browserTest(`a hydrated page ${held}`, target, async (page) => {
      await page.goto(path)
      expect(await outline(page, "kept")).toBe("rgb(1, 2, 3)")
      await follow(page, "/after", "After")
      await page.waitFor(
        () => page.evaluate<boolean>(`document.getElementById("fresh") !== null`),
        (shown) => shown,
        "the island of the next page",
      )
      await Bun.sleep(500)
      expect(await outline(page, "kept")).toBe("rgb(1, 2, 3)")
      expect(await outline(page, "fresh")).toBe("rgb(1, 2, 3)")
      expect(page.problems()).toEqual([])
    })
})

browserDescribe("an island's styles after a swap away from an island page that holds them", () => {
  let server: Awaited<ReturnType<typeof previewFixture>> | undefined
  beforeAll(async () => {
    server = await previewFixture("page-styles-react", "island-styles-swap", async (root) => {
      const holder = (title: string, sheet: string, on: string) => `import { Island } from "@hamur/adapter-react"
import Boxed from "../islands/Boxed.tsx"
import "./${sheet}.css"

export const meta = { hydrate: "islands" }

export default function Page() {
  return (
    <main>
      <h1>${title}</h1>
      <nav data-hamur-swap="">
        <a href="/only">Only</a>
      </nav>
      <Island component={Boxed} props={{}} on="${on}" />
    </main>
  )
}
`
      const files: Record<string, string> = {
        "app/islands/boxed.css": outlined("boxed"),
        "app/islands/Boxed.tsx":
          'import "./boxed.css"\n\nexport default function Boxed() {\n  return <p id="boxed" className="boxed">Boxed</p>\n}\n',
        "app/pages/holds.css": "h1 {\n  color: rgb(4, 5, 6);\n}\n",
        "app/pages/holds.tsx": holder("Holds", "holds", "load"),
        "app/pages/only.css": "h1 {\n  color: rgb(7, 8, 9);\n}\n",
        "app/pages/only.tsx": holder("Only", "only", "only"),
      }
      for (const [file, source] of Object.entries(files)) await Bun.write(join(root, file), source)
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "the next page links the island's own file",
    { label: "island-styles-swap", origin: () => server!.origin, output: () => server?.output() ?? "" },
    async (page) => {
      await page.gotoScriptFree("/holds")
      await page.waitFor(
        () => outline(page, "boxed"),
        (color) => color === "rgb(1, 2, 3)",
        "the styles of the island",
      )
      expect(await page.evaluate<number>(`document.querySelectorAll("[data-hamur-holds]").length`)).toBe(1)
      await page.evaluate(`void (window.__kept = true)`)
      await Bun.sleep(500)
      await follow(page, "/only", "Only")
      expect(await page.evaluate<boolean>(`window.__kept === true`)).toBe(true)
      await page.waitFor(
        () => outline(page, "boxed").catch(() => ""),
        (color) => color === "rgb(1, 2, 3)",
        "the styles of the island after the swap",
      )
      expect(page.problems()).toEqual([])
    },
  )
})
