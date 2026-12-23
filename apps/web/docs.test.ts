import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseMarkdown } from "hamur/markdown"
import { jsxOf } from "../../packages/hamur/src/build/source-scan.ts"
import { MODULE_REPLACEMENTS } from "../../packages/hamur/src/cli/migrate/modules.ts"
import { agentsBlock } from "../../packages/hamur/src/cli/agents.ts"
import { FIRST_PARTY_MODULES } from "../../packages/hamur/src/cli/modules.ts"
import { documentedNames, entryPoints, exportNames } from "../../scripts/check-api-docs.ts"
import { docsEntries } from "./build/docs-loader.ts"
import { moduleSteps } from "./build/module-samples.ts"
import registry from "./data/modules.json" with { type: "json" }
import { appFile } from "./lib/app-file.ts"
import { publishedId } from "./lib/heading-id.ts"
import { firstPartySentence, type RegistryEntry } from "./lib/module-list.ts"
import { SECTIONS, pagesOf, sectionOf } from "./lib/nav-groups.ts"

const docsSite = import.meta.dir

test.each([
  ["data/tasks-define.ts", "server/tasks/reports/clean.ts"],
  ["server/mcp-posts.ts", "server/mcp-posts.ts"],
  ["modules/runtime/server.ts", "modules/runtime/server.ts"],
  ["recipes/file-uploads-client.ts", "app/send-image.ts"],
])("the caption of %s uses the sample's own path before a path in the preceding paragraph", async (file, path) => {
  const code = await Bun.file(join(docsSite, "samples", file)).text()
  expect(appFile(file, code)).toBe(path)
})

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

  test("a table loses the padding of its cells, and a code block keeps its spaces", async () => {
    const root = await fixtureRoot({
      "content/1-page.md": [
        "| Name   | Text        |",
        "| ------ | :---------: |",
        "| `a\\|b` |             |",
        "",
        "```md",
        "| Name   | Text   |",
        "```",
        "",
        "@include samples/table.md",
      ].join("\n"),
      "samples/table.md": "| A    | B    |\n",
    })
    const body = (await docsEntries(root))[0]!.body
    await rm(root, { recursive: true, force: true })
    expect(body).toBe(
      [
        "| Name | Text |",
        "| --- | :---: |",
        "| `a\\|b` | |",
        "",
        "```md",
        "| Name   | Text   |",
        "```",
        "",
        "````md [table.md]",
        "| A    | B    |",
        "````",
      ].join("\n"),
    )
  })

  test("a migration guide shows each file that its samples import", async () => {
    const missing: string[] = []
    for await (const page of new Bun.Glob("15*.md").scan(join(docsSite, "content"))) {
      const text = await Bun.file(join(docsSite, "content", page)).text()
      const shown = [...text.matchAll(/^@include (samples\/\S+)/gm)].map((match) => match[1]!)
      for (const sample of shown.filter((path) => /\.tsx?$/.test(path))) {
        const code = await Bun.file(join(docsSite, sample)).text()
        for (const [, target] of code.matchAll(/from "(\.[^"]+)"/g)) {
          if (target!.endsWith("/hamur.config.ts")) continue
          const file = join(sample, "..", target!.replace(/\?.*$/, ""))
          if (!shown.some((path) => path === file || path.replace(/\.\w+$/, "") === file))
            missing.push(`${page}: ${sample} imports ${target}`)
        }
      }
    }
    expect(missing).toEqual([])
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
    const known = new Set(["/changelog", "/docs/all", ...entries.map((entry) => entry.path)])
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

const MODULE_HEADING = "Use a first-party module before you add a package"

/** Published `@hamur/*` packages that are not modules, with the reason. */
const NOT_MODULES: Record<string, string> = {
  "@hamur/fumadocs": "the Fumadocs provider",
  "@hamur/starters": "the files of `hamur init --template`",
}

describe("the module table of the agent page", () => {
  const entries = registry as RegistryEntry[]
  const firstParty = entries.filter((entry) => entry.firstParty)

  async function section(): Promise<string> {
    const page = (await docsEntries(docsSite)).find((entry) => entry.path === "/agents/hamur")!.body
    const start = page.indexOf(`## ${MODULE_HEADING}\n`)
    expect(start).toBeGreaterThan(-1)
    const end = page.indexOf("\n## ", start + 1)
    return page.slice(start, end === -1 ? undefined : end)
  }

  async function rows(): Promise<Array<{ use: string; text: string; page: string }>> {
    return [...(await section()).matchAll(/^\|[^|]+\|\s*`([^`]+)`\s*\|\s*\[([^\]]+)\]\(([^)]+)\)\s*\|$/gm)].map(
      (match) => ({
        use: match[1]!,
        text: match[2]!,
        page: match[3]!.split("#")[0]!,
      }),
    )
  }

  test("has one row for each first-party module of the registry, in its order", async () => {
    expect((await rows()).map((row) => row.use)).toEqual(firstParty.map((entry) => entry.npm))
  })

  test("each row links the page its module has, and that page exists", async () => {
    const pages = new Set((await docsEntries(docsSite)).map((entry) => entry.path))
    for (const row of await rows()) {
      const module = FIRST_PARTY_MODULES.find((entry) => entry.package === row.use)
      expect(module, row.use).toBeDefined()
      expect(row.page, row.use).toBe(module!.page)
      expect(pages.has(row.page), row.page).toBe(true)
    }
  })

  test("every published @hamur package is a registry entry, an adapter, a package of the UI kit or in NOT_MODULES", async () => {
    const listed = new Set(entries.map((entry) => entry.npm))
    const unlisted: string[] = []
    for (const dir of await readdir(join(docsSite, "../../packages"))) {
      const file = Bun.file(join(docsSite, "../../packages", dir, "package.json"))
      if (!(await file.exists())) continue
      const pkg = (await file.json()) as { name: string; private?: boolean }
      if (pkg.private || !pkg.name.startsWith("@hamur/")) continue
      if (dir.startsWith("adapter-") || dir === "ui" || dir.startsWith("ui-")) continue
      if (!listed.has(pkg.name) && !(pkg.name in NOT_MODULES))
        unlisted.push(`packages/${dir} is published and is not in apps/web/data/modules.json`)
    }
    expect(unlisted).toEqual([])
    for (const name of Object.keys(NOT_MODULES)) expect(listed.has(name), name).toBe(false)
  })

  test("names the commands and the two rules", async () => {
    const text = await section()
    for (const part of [
      "bunx hamur module add",
      "bunx hamur module replaces",
      "Prefer the module.",
      "A package is fine when no row fits.",
    ])
      expect(text).toContain(part)
  })

  test("the heading that the rules block and the skill quote is a heading of the page", async () => {
    const page = (await docsEntries(docsSite)).find((entry) => entry.path === "/agents/hamur")!.body
    const headings = [...page.matchAll(/^## (.+)$/gm)].map((match) => match[1])
    const skill = await Bun.file(join(docsSite, "../../packages/hamur/skills/hamur/SKILL.md")).text()
    for (const text of [agentsBlock("react", "bun"), skill]) {
      const quoted = /section "([^"]+)"/.exec(text)?.[1]
      expect(headings).toContain(quoted ?? "")
    }
    expect(headings).toContain(MODULE_HEADING)
  })

  test("every module of MODULE_REPLACEMENTS has a row", async () => {
    const used = new Set((await rows()).map((row) => row.use))
    const missing = MODULE_REPLACEMENTS.map((entry) => `@hamur/${entry.module}`).filter((name) => !used.has(name))
    expect(missing).toEqual([])
  })
})

describe("moduleSteps", () => {
  test("every page of a first-party module has its samples", async () => {
    const pages = FIRST_PARTY_MODULES.filter(
      (entry, at) => FIRST_PARTY_MODULES.findIndex(({ page }) => page === entry.page) === at,
    )
    for (const { name } of pages) await moduleSteps(name, docsSite)
  })

  test("a named export is shown with the imports and without the rest of its file", async () => {
    const { use } = await moduleSteps("db", docsSite)
    expect(use?.code).toStartWith("import ")
    expect(use?.code).toContain("export const listTodos = ")
    expect(use?.code.match(/^export /gm)).toHaveLength(1)
  })

  test("a sample that is gone, or lost the export, fails the build", async () => {
    const root = await fixtureRoot({ "samples/data/database-config.ts": "export default {}\n" })
    try {
      const gone = "The page of @hamur/db shows samples/data/database-query.ts, which does not exist"
      await expect(moduleSteps("db", root)).rejects.toThrow(gone)
      await Bun.write(join(root, "samples/data/database-query.ts"), "export const other = 1\n")
      const lost = "The page of @hamur/db shows listTodos of samples/data/database-query.ts, which has no such export"
      await expect(moduleSteps("db", root)).rejects.toThrow(lost)
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})

describe("firstPartySentence", () => {
  const entry = (name: string, firstParty = true): RegistryEntry => ({
    name,
    npm: `@hamur/${name}`,
    description: "",
    category: "",
    frameworks: "all",
    repo: "",
    firstParty,
  })

  test("joins two entries with and", () => {
    expect(firstPartySentence([entry("a"), entry("b")])).toBe(
      "Its first-party modules are `@hamur/a` and `@hamur/b`; use one before you add a package for the same job.",
    )
  })

  test("joins three entries with commas and an and before the last, in file order", () => {
    expect(firstPartySentence([entry("a"), entry("b"), entry("c")])).toBe(
      "Its first-party modules are `@hamur/a`, `@hamur/b` and `@hamur/c`; use one before you add a package for the same job.",
    )
  })

  test("skips an entry that is not first-party", () => {
    expect(firstPartySentence([entry("a"), entry("x", false), entry("b")])).toContain("`@hamur/a` and `@hamur/b`;")
  })

  test("names every first-party package of the registry once and holds one full stop", () => {
    const sentence = firstPartySentence()
    for (const entry of (registry as RegistryEntry[]).filter((entry) => entry.firstParty))
      expect(sentence.split(`\`${entry.npm}\``)).toHaveLength(2)
    expect(sentence.match(/\./g)).toHaveLength(1)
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

  test("/agents/hamur names the layout, the reads rule and the zero-dependency rule", async () => {
    const page = (await docsEntries(docsSite)).find((entry) => entry.path === "/agents/hamur")!.body
    for (const text of [
      "app/pages/",
      "app/layouts/",
      "server/",
      "shared/",
      "public/",
      "hamur.config.ts",
      "export const reads",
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
