import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { checkLinks, linksOf } from "./check-links.ts"

const roots: string[] = []

function site(pages: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-links-"))
  roots.push(root)
  for (const [name, content] of Object.entries(pages)) {
    const full = join(root, "apps/web/content", name)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const report = async (root: string) => (await checkLinks(root)).map((v) => `${v.file}:${v.line}: ${v.link}`)

test("a link to a missing page fails with file:line and the link", async () => {
  const root = site({ "03-routing.md": "# Routing\n\nSee [x](/missing-page).\n", "01-start.md": "# Start\n" })
  expect(await report(root)).toEqual(["apps/web/content/03-routing.md:3: /missing-page"])
})

test("a link to a missing anchor fails, and a heading id on the page or another page passes", async () => {
  const root = site({
    "01-start.md":
      "# Start\n\n## Set up `bun`\n\n[a](#set-up-bun) [b](/routing#route-files) [c](/routing#nope) [d](#nope)\n",
    "02-routing.md": "# Routing\n\n## Route files\n\n[up](./start#set-up-bun) [rel](start)\n",
  })
  expect(await report(root)).toEqual([
    "apps/web/content/01-start.md:5: /routing#nope",
    "apps/web/content/01-start.md:5: #nope",
  ])
})

test("links in fenced and inline code and external links are skipped", async () => {
  const root = site({
    "01-start.md": [
      "# Start",
      "",
      "`[x](/missing)` and [y](https://example.com/missing) and [z](mailto:a@b.c)",
      "",
      "````md",
      "[a](/missing)",
      "```",
      "[b](/missing)",
      "````",
      "",
      "```",
      "[c](/missing)",
      "```",
      "",
    ].join("\n"),
  })
  expect(await report(root)).toEqual([])
})

test("linksOf reads angle-bracket destinations and skips what follows a closed fence only", () => {
  expect(linksOf('[a](</x y>)\n```\n[b](/b)\n```\n[c](/c "title")\n')).toEqual([
    { line: 1, link: "/x y" },
    { line: 5, link: "/c" },
  ])
})
