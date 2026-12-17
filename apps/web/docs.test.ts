import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseMarkdown } from "hamur/markdown"
import { jsxOf } from "../../packages/hamur/src/build/source-scan.ts"
import { documentedNames, entryPoints, exportNames } from "../../scripts/check-api-docs.ts"
import { docsEntries } from "./build/docs-loader.ts"
import { publishedId } from "./lib/heading-id.ts"
import { SECTIONS, pagesOf, sectionOf } from "./lib/nav-groups.ts"

const docsSite = import.meta.dir

let fixture = ""

async function fixtureRoot(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-docs-"))
  for (const [name, text] of Object.entries(files)) {
    await mkdir(join(root, name, ".."), { recursive: true })
    await Bun.write(join(root, name), text)
  }
  return root
}

beforeAll(async () => {
  fixture = await fixtureRoot({
    "content/01-start.md": "# Start\n\n## Hamur first\n\nHamur is here. [back](/hamur#first)\n",
    "content/02.5-hamur.md": "# Hamur\n",
    "content/02-before.md": "# Before\n",
    "content/03-more/index.md": "# More\n",
    "content/03-more/01-deep.md": "# Deep\n\n@include samples/deep.ts\n",
    "content/_draft.md": "# Draft\n",
    "samples/deep.ts": "export const deep = 1;\n",
  })
})

afterAll(() => rm(fixture, { recursive: true, force: true }))

describe("docsEntries", () => {
  test("a path is the file name without its number prefix and a folder's index is the folder's path and sorts by its file name, after the numbered pages", async () => {
    const entries = await docsEntries(fixture)
    expect(entries.map((entry) => entry.path)).toEqual(["/start", "/before", "/hamur", "/more/deep", "/more"])
    expect(entries.filter((entry) => entry.directoryIndex).map((entry) => entry.path)).toEqual(["/more"])
  })

  test("the stem orders by the number prefix, `02.5` after `02`, and drops the `-`", async () => {
    const entries = await docsEntries(fixture)
    expect(entries.map((entry) => entry.stem)).toEqual([
      "1000.start",
      "2000.before",
      "2500.hamur",
      "3000.more/1000.deep",
      "3000.more/index",
    ])
  })

  test("an include becomes a code block named after the sample", async () => {
    const deep = (await docsEntries(fixture)).find((entry) => entry.path === "/more/deep")!
    expect(deep.body).toContain("````ts [deep.ts]\nexport const deep = 1;\n````")
  })

  test("an include of examples/ reads the file from the checkout above apps/web", async () => {
    const parent = await fixtureRoot({
      "examples/demo/a.ts": "export const demo = 1;\n",
      "apps/web/content/01-a.md": "# A\n\n@include examples/demo/a.ts\n",
    })
    try {
      const [entry] = await docsEntries(join(parent, "apps/web"))
      expect(entry!.body).toContain("````ts [examples/demo/a.ts]\nexport const demo = 1;\n````")
    } finally {
      await rm(parent, { recursive: true, force: true })
    }
  })

  test("an include that does not exist is an error", async () => {
    const root = await fixtureRoot({ "content/01-a.md": "# A\n\n@include samples/none.ts\n" })
    try {
      await expect(docsEntries(root)).rejects.toThrow("includes samples/none.ts, which does not exist")
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  test("two files that end at the same URL fail", async () => {
    const root = await fixtureRoot({ "content/core.md": "# A\n", "content/01-core.md": "# B\n" })
    try {
      await expect(docsEntries(root)).rejects.toThrow(/has the same URL \/core as another content file/)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

describe("the content of the repository", () => {
  test("every page loads, with every include found, and the API reference keeps the real name", async () => {
    const entries = await docsEntries(docsSite)
    expect(entries.length).toBeGreaterThan(30)
    expect(entries.find((entry) => entry.path === "/api-reference/hamur")!.body).toContain("hamur")
  })
})

describe("the menu", () => {
  const listed = SECTIONS.flatMap(pagesOf)

  test("every page is in one group of lib/nav-groups.ts", async () => {
    const entries = (await docsEntries(docsSite)).filter((entry) => !entry.path.startsWith("/errors/"))
    const known = new Set(["/roadmap", "/changelog", ...entries.map((entry) => entry.path)])
    const menu = "apps/web/lib/nav-groups.ts"
    const problems = [
      ...entries
        .filter((entry) => !listed.includes(entry.path))
        .map((entry) => `${entry.path} is not in the menu: add it to a group in ${menu}`),
      ...listed
        .filter((path, at) => listed.indexOf(path) !== at)
        .map((path) => `${path} is in the menu twice: keep it in one group in ${menu}`),
      ...listed.filter((path) => !known.has(path)).map((path) => `${path} is not a page: remove it from ${menu}`),
    ]
    expect(problems).toEqual([])
  })

  test("a page the menu does not list still has a section", () => {
    expect(["/", "/routing", "/errors", "/errors/HAMUR_E0001"].map((path) => sectionOf(path).title)).toEqual([
      "Start",
      "Guide",
      "Guide",
      "Reference",
    ])
  })
})

describe("heading anchors", () => {
  test("every anchor the docs had before they moved to @hamur/content still exists on its page", async () => {
    const entries = new Map((await docsEntries(docsSite)).map((entry) => [entry.path, entry]))
    const published = (await Bun.file(join(docsSite, "test/anchors.txt")).text()).split("\n").filter(Boolean)
    const ids = new Map<string, Set<string>>()
    for (const path of new Set(published.map((line) => line.split("#")[0]!))) {
      const document = await parseMarkdown(entries.get(path)!.body, { file: path })
      ids.set(path, new Set(document.headings.map((heading) => publishedId(heading.id))))
    }
    const missing = published.filter((line) => !ids.get(line.split("#")[0]!)!.has(line.slice(line.indexOf("#") + 1)))
    expect(missing).toEqual([])
  })

  test("an id loses its underscores and keeps one hyphen for a run of them", () => {
    expect([
      publishedId("app_root_id"),
      publishedId("hamur-preview---check"),
      publishedId("--analyzehtml"),
      publishedId("post-_hamurcontentquery"),
    ]).toEqual(["approotid", "hamur-preview-check", "analyzehtml", "post-hamurcontentquery"])
  })
})

describe("the agent page", () => {
  const escape = (name: string) => name.replace(/[$]/g, "\\$&")

  test("/agents/hamur names every adapter API that check:api-docs lists", async () => {
    const repo = join(docsSite, "../..")
    const page = (await docsEntries(docsSite)).find((entry) => entry.path === "/agents/hamur")!.body
    const adapters = entryPoints(repo).find((entry) => entry.name === "@hamur/adapter-*")!
    const listed = new Set(
      await Promise.all(
        adapters.indexes.map(async (index) => exportNames(await Bun.file(join(repo, index)).text(), jsxOf(index))),
      ).then((lists) => lists.flat()),
    )
    for (const name of documentedNames(await Bun.file(join(repo, adapters.page)).text())) listed.add(name)
    expect(listed.size).toBeGreaterThan(100)
    const missing = [...listed].filter((name) => !new RegExp(`(?<![\\w$])${escape(name)}(?![\\w$])`).test(page))
    expect(missing).toEqual([])
  })

  test("/agents/hamur names the layout, the loader rule and the zero-dependency rule", async () => {
    const page = (await docsEntries(docsSite)).find((entry) => entry.path === "/agents/hamur")!.body
    for (const text of [
      "app/pages/",
      "app/layouts/",
      "server/",
      "shared/",
      "public/",
      "hamur.config.ts",
      ".load.ts",
      "defineHandler",
      "useFetch",
      "Form action=",
      "no auto-imports",
      "dependencies",
      "node_modules/hamur/docs/",
    ])
      expect(page.toLowerCase(), text).toContain(text.toLowerCase())
  })
})
