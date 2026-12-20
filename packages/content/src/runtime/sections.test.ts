import { expect, test } from "bun:test"
import { parseMarkdown } from "hamur/markdown"
import { QueryError } from "./query.ts"
import { resolveSectionOptions, searchSectionsOf, sectionsOf, type SearchSectionsOptions } from "./sections.ts"

const SOURCE =
  "Intro text.\n\n# Guide\n\nGuide text with `code`.\n\n## Install\n\nRun it.\n\n```bash\nbun add x\n```\n\n### Details\n\nDeep *words*.\n\n## Use\n\nUse it.\n"

async function sections(options?: SearchSectionsOptions, title: string | undefined = "Page") {
  const { ast } = await parseMarkdown(SOURCE)
  return sectionsOf({ path: "/guide", title, body: ast }, resolveSectionOptions(options))
}

test("a page splits at every heading with its path, heading id, parent titles and level", async () => {
  expect(await sections()).toEqual([
    { id: "/guide", title: "Page", titles: [], content: "Intro text.", level: 1 },
    { id: "/guide#guide", title: "Guide", titles: [], content: "Guide text with code.", level: 1 },
    { id: "/guide#install", title: "Install", titles: ["Guide"], content: "Run it. bun add x", level: 2 },
    { id: "/guide#details", title: "Details", titles: ["Guide", "Install"], content: "Deep words.", level: 3 },
    { id: "/guide#use", title: "Use", titles: ["Guide"], content: "Use it.", level: 2 },
  ])
})

test("minHeading and maxHeading keep other headings as text of the section above", async () => {
  const found = await sections({ minHeading: "h2", maxHeading: "h2" })
  expect(found.map((section) => section.id)).toEqual(["/guide", "/guide#install", "/guide#use"])
  expect(found[0]!.content).toBe("Intro text. Guide Guide text with code.")
  expect(found[1]!.content).toBe("Run it. bun add x Details Deep words.")
  expect(found[1]!.titles).toEqual([])
})

test("ignoredTags drops the text of those elements, a code block with pre or code", async () => {
  expect((await sections({ ignoredTags: ["pre"] }))[2]!.content).toBe("Run it.")
  expect((await sections({ ignoredTags: ["code"] }))[1]!.content).toBe("Guide text with .")
  expect((await sections({ ignoredTags: ["code"] }))[2]!.content).toBe("Run it.")
})

test("text before the first heading is a section only when it has text or the title is not an h1 section", async () => {
  const { ast } = await parseMarkdown("# Only\n\nBody.\n")
  expect(sectionsOf({ path: "/a", title: "Only", body: ast }, resolveSectionOptions())).toEqual([
    { id: "/a#only", title: "Only", titles: [], content: "Body.", level: 1 },
  ])
  expect(sectionsOf({ path: "/a", title: "Only", body: ast }, resolveSectionOptions({ minHeading: "h2" }))).toEqual([
    { id: "/a", title: "Only", titles: [], content: "Only Body.", level: 1 },
  ])
})

test("the link markdown.headingLinks gives a heading is no text of a title or a content", async () => {
  const { ast } = await parseMarkdown(SOURCE)
  for (const headingLinks of ["prepend", "wrap"] as const) {
    const linked = await parseMarkdown(SOURCE, { headingLinks })
    expect(JSON.stringify(linked.ast)).toContain('"#install"')
    for (const options of [{}, { maxHeading: "h2" }] as SearchSectionsOptions[]) {
      const split = (body: typeof ast) => sectionsOf({ path: "/a", title: "A", body }, resolveSectionOptions(options))
      expect(split(linked.ast)).toEqual(split(ast))
    }
  }
})

test("a bad option is refused with queryCollectionSearchSections in the message", async () => {
  const query = (() => {
    throw new Error("not reached")
  }) as never
  await expect(searchSectionsOf(query, { minHeading: "h7" as never })).rejects.toThrow(
    'queryCollectionSearchSections: minHeading must be "h1" to "h6" (got "h7")',
  )
  await expect(searchSectionsOf(query, { minHeading: "h4", maxHeading: "h2" })).rejects.toThrow(
    "queryCollectionSearchSections: minHeading h4 is deeper than maxHeading h2",
  )
  await expect(searchSectionsOf(query, { ignoredTags: "code" as never })).rejects.toBeInstanceOf(QueryError)
})

test("searchSectionsOf selects path, title and body once and splits every row", async () => {
  const { ast } = await parseMarkdown("## A\n\nText.\n")
  const calls: string[][] = []
  const builder = {
    select: (...fields: string[]) => (calls.push(fields), builder),
    all: async () => [{ path: "/x", title: "X", body: ast }],
  }
  expect(await searchSectionsOf(() => builder as never)).toEqual([
    { id: "/x#a", title: "A", titles: [], content: "Text.", level: 2 },
  ])
  expect(calls).toEqual([["path", "title", "body"]])
})
