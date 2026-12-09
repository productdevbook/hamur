import { afterAll, beforeAll, describe, expect } from "bun:test"
import { rename } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, devFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

const GUIDE = "app/pages/guide.mdx"
const UPDATED_MS = 5_000

const TOC_LAYOUT = `import { useMarkdownPage } from "@hamur/adapter-react"
import type { ReactNode } from "react"

export default function TocLayout({ children }: { children?: ReactNode }) {
  const page = useMarkdownPage()
  return (
    <div>
      <p>{\`Frontmatter label: \${page?.frontmatter.label}\`}</p>
      <p>{\`Toc: \${page?.toc.map((link) => link.text).join("|")}\`}</p>
      {children}
    </div>
  )
}
`

const guide = (label: string, intro: string, second: string) => `---
title: Guide
label: ${label}
layout: toc
meta:
  serverOnly: true
---

# Guide

${intro}

## Install it

## ${second}
`

/** Replaces a file in one rename, so the watcher sees one change. */
async function write(root: string, file: string, source: string): Promise<void> {
  await Bun.write(join(root, `${file}.tmp`), source)
  await rename(join(root, `${file}.tmp`), join(root, file))
}

const prepare = async (root: string) => {
  await Bun.write(join(root, "app/heavy.ts"), `export const HEAVY = "heavy";\n`)
  await Bun.write(join(root, "app/layouts/toc.tsx"), TOC_LAYOUT)
  await Bun.write(join(root, GUIDE), guide("one", "First intro.", "Run it"))
}

browserDescribe("server-only MDX page in hamur dev", () => {
  describe("server-only-pages-react · dev", () => {
    let server: Awaited<ReturnType<typeof devFixture>>
    beforeAll(
      async () => void (server = await devFixture("server-only-pages-react", "mdx-hmr", prepare)),
      SERVER_TIMEOUT,
    )
    afterAll(() => server?.stop())

    /** Saves the page and waits for the document the dev server reloads the browser into to start. */
    async function edit(page: Page, source: string): Promise<void> {
      const documents = page.documents.length
      await write(server.root, GUIDE, source)
      await page.waitFor(
        async () => page.documents.length,
        (count) => count > documents,
        "the browser to reload the page",
        UPDATED_MS,
      )
      await page.settle()
    }

    browserTest(
      "an edit to a server-only MDX page's text, a heading and a frontmatter field reaches the page and useMarkdownPage()",
      {
        label: "server-only-mdx-hmr",
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      },
      async (page) => {
        try {
          await page.goto("/guide")
          await page.waitForLines(["First intro.", "Toc: Install it|Run it", "Frontmatter label: one"])

          await edit(page, guide("one", "Second intro.", "Run it"))
          await page.waitForLines(["Second intro.", "Toc: Install it|Run it", "Frontmatter label: one"])

          await edit(page, guide("two", "Second intro.", "Run it twice"))
          await page.waitForLines(["Second intro.", "Toc: Install it|Run it twice", "Frontmatter label: two"])
          expect(page.problems()).toEqual([])
        } finally {
          await write(server.root, GUIDE, guide("one", "First intro.", "Run it"))
        }
      },
      90_000,
    )
  })
})
