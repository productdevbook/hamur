import { expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { collectionEntries, type IndexContext } from "../build/index.ts"
import type { ContentEntry } from "../types.ts"
import { generatedIn, type LoadedChunk } from "./generated.ts"
import { appGrant } from "./grant.ts"
import { rowPage } from "./page-fields.ts"
import { createStore } from "./store.ts"

const entry = (fields: Record<string, unknown>) =>
  ({ collection: "docs", id: "a", path: "/a", ...fields }) as unknown as ContentEntry

test("a list that reads no field of the document never reads the body", () => {
  const body: unknown[] = ["root", {}]
  let reads = 0
  Object.defineProperty(body, 2, {
    enumerable: true,
    get: () => {
      reads++
      return ["p", {}, "Words."]
    },
  })
  const page = rowPage(entry({ title: "A", description: "B", body })) as unknown as Record<string, unknown>
  expect([page.title, page.description, page.seo, page.navigation, page.draft]).toEqual([
    "A",
    "B",
    { title: "A", description: "B" },
    true,
    false,
  ])
  expect(reads).toBe(0)
  expect(page.excerpt).toEqual(["root", {}, ["p", {}, "Words."]])
  const once = reads
  expect([page.toc, page.readingTime]).toEqual([[], 1])
  expect(reads).toBe(once)
})

test("a body that is no document reads as the nodes it holds", () => {
  expect(rowPage(entry({ body: { nope: true } })) as unknown).toMatchObject({ body: ["root", {}], headings: [] })
  expect(rowPage(entry({ body: ["root", {}, null, ["h2", {}, "Part", 4], ["h2"]] })) as unknown).toMatchObject({
    headings: [{ depth: 2, id: "part", text: "Part" }],
  })
})

/** The entry of `docs/a.md` with this text, as the store of a mixed collection gives it: from the index, through the chunk its module exports. */
async function fileEntry(text: string, hooks?: NonNullable<IndexContext["hooks"]>): Promise<ContentEntry> {
  const root = await mkdtemp(join(tmpdir(), "hamur-content-page-fields-"))
  try {
    await Bun.write(join(root, "content/docs/a.md"), text)
    const entries = () =>
      collectionEntries(
        "docs",
        { type: "page", source: "docs/*.md" },
        {
          rootDir: root,
          buildDir: join(root, ".hamur"),
          digest: "one",
          markdown: {},
          dev: false,
          log: () => {},
          ...(hooks ? { hooks } : {}),
        },
      )
    await entries()
    const cached = await entries()
    const chunk = JSON.parse(JSON.stringify({ default: cached, generated: cached.map(generatedIn) })) as LoadedChunk
    const store = createStore({ docs: { type: "page", expose: true, mixed: true, load: async () => chunk } })
    return (await store.entries(appGrant("docs")))[0]!
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

const BODY = ["root", {}, ["h1", {}, "New"], ["p", {}, "New words."]]
/** The page of a row with `data` and `BODY` over `file`. */
const overlaid = (file: ContentEntry, data: Record<string, unknown> = {}) =>
  rowPage({ ...file, ...data, body: BODY } as ContentEntry, {}, { file, row: { data, body: BODY } }) as unknown

test("a row's body replaces the title, the description and the seo the build made of the file's", async () => {
  expect(overlaid(await fileEntry("# Old\n\nOld words.\n"))).toMatchObject({
    title: "New",
    description: "New words.",
    seo: { title: "New", description: "New words." },
  })
})

test("what the file's front matter writes stays under a row's body, also when it equals what the build would make", async () => {
  const body = "# Keep\n\nKept words.\n"
  const kept = { title: "Keep", description: "Kept words." }
  expect(overlaid(await fileEntry(`---\ntitle: Keep\ndescription: Kept words.\n---\n\n${body}`))).toMatchObject({
    ...kept,
    seo: kept,
  })
  expect(
    overlaid(await fileEntry(`---\nseo:\n  title: Keep\n  description: Kept words.\n---\n\n${body}`)),
  ).toMatchObject({ title: "New", description: "New words.", seo: kept })
})

test("what a row writes stays, also when it equals what the build made of the file", async () => {
  const file = await fileEntry("# Old\n\nOld words.\n")
  expect(overlaid(file, { title: "Old", seo: { description: "Old words." } })).toMatchObject({
    title: "Old",
    description: "New words.",
    seo: { title: "Old", description: "Old words." },
  })
})

test("a row without a body keeps the file's document, and its title reaches the seo the build made", async () => {
  const file = await fileEntry("# Old\n\nOld words.\n")
  const data = { title: "New" }
  expect(rowPage({ ...file, ...data } as ContentEntry, {}, { file, row: { data } }) as unknown).toEqual({
    ...file,
    title: "New",
    seo: { title: "New", description: "Old words." },
  })
})

test("a seo title the build made follows the row when a hook changed the title alone", async () => {
  const file = await fileEntry("# Old\n\nOld words.\n", {
    beforeParse: async () => {},
    afterParse: async (_file, entry) => void (entry.title = `Docs: ${entry.title}`),
  })
  expect(file as unknown).toMatchObject({ title: "Docs: Old", seo: { title: "Old" } })
  expect(overlaid(file, { title: "New" })).toMatchObject({ title: "New", seo: { title: "New" } })
  expect(overlaid(file)).toMatchObject({ title: "Docs: Old", seo: { title: "Docs: Old" } })
  const data = { order: 1 }
  expect(rowPage({ ...file, ...data } as ContentEntry, {}, { file, row: { data } }) as unknown).toMatchObject({
    title: "Docs: Old",
    seo: { title: "Old" },
  })
})
