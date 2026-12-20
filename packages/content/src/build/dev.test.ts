import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { parseMarkdown } from "hamur/markdown"
import type { StandardSchemaV1 } from "hamur/server"
import { glob } from "../loaders/glob.ts"
import type { ContentConfig, ContentEntry } from "../types.ts"
import {
  changedIds,
  collectionsOf,
  createContentUpdater,
  devRouteServes,
  fileIds,
  sourceDirs,
  type ContentFailure,
  type ContentFixed,
  type ContentUpdate,
} from "./dev.ts"
import { buildIndex, collectionEntries, storeModule, type IndexContext } from "./index.ts"
import { clientModule } from "./query.ts"
import { searchModule } from "./search.ts"
import { diagnostic } from "hamur/kit"

let root: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-content-dev-"))
})
afterEach(() => rm(root, { recursive: true, force: true }))

const files = async (entries: Record<string, string>): Promise<void> => {
  for (const [path, text] of Object.entries(entries)) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), text)
  }
}

const dated: StandardSchemaV1 = {
  "~standard": {
    version: 1,
    vendor: "test",
    validate(value) {
      const data = value as Record<string, unknown>
      if (typeof data.date !== "string") return { issues: [{ message: "Expected string", path: [{ key: "date" }] }] }
      return { value: data }
    },
  },
}

const CONFIG: ContentConfig = {
  collections: {
    blog: { type: "page", source: "blog/*.md", schema: dated },
    docs: { type: "page", source: { include: "**/*.md", cwd: "docs", prefix: "/docs" } },
    people: { type: "data", source: "people/*.yml" },
  },
}

/** The dev index of `setupIndex` without a Hamur context: the same `buildIndex` and `collectionEntries`. */
function devIndex(config: ContentConfig, parsed: string[] = [], slow?: (source: string) => Promise<void>) {
  const ctx: IndexContext = {
    rootDir: root,
    buildDir: join(root, ".hamur"),
    digest: "config",
    markdown: {},
    dev: true,
    log: () => {},
    parseMarkdown: async (source, options) => {
      parsed.push(source)
      await slow?.(source)
      return parseMarkdown(source, options)
    },
  }
  let index: Promise<Record<string, ContentEntry[]>> | undefined
  const read = () => (index ??= buildIndex(config, ctx))
  return {
    read,
    async rebuild(name: string) {
      const current = await read()
      return (current[name] = await collectionEntries(name, config.collections[name]!, ctx))
    },
  }
}

function updater(index: ReturnType<typeof devIndex>, config = CONFIG) {
  const updates: ContentUpdate[] = []
  const failures: ContentFailure[] = []
  const fixes: ContentFixed[] = []
  const instance = createContentUpdater({
    config,
    rootDir: root,
    index,
    update: (update) => void updates.push(update),
    fail: (failure) => void failures.push(failure),
    fixed: (fixed) => void fixes.push(fixed),
  })
  return {
    updates,
    failures,
    fixes,
    errors: instance.errors,
    changed: (file: string) => instance.changed(join(root, file)),
  }
}

test("a file feeds the collections whose source matches it, and a loader collection anything below content/", () => {
  const config: ContentConfig = {
    collections: { ...CONFIG.collections, remote: { type: "data", loader: { name: "remote", load: async () => {} } } },
  }
  expect(collectionsOf(config, root, join(root, "content/blog/a.md"))).toEqual(["blog", "remote"])
  expect(collectionsOf(config, root, join(root, "content/docs/1.guide/1.install.md"))).toEqual(["docs", "remote"])
  expect(collectionsOf(config, root, join(root, "content/people/ada.yml"))).toEqual(["people", "remote"])
  expect(collectionsOf(config, root, join(root, "app/pages/index.tsx"))).toEqual([])
  expect(collectionsOf(CONFIG, root, join(root, "content.config.ts"))).toEqual([])
})

test("the watched files are what the globs match below the cwd of each source, also outside the app, and the base of glob(); a repository, another loader and rows have none", () => {
  const config: ContentConfig = {
    collections: {
      ...CONFIG.collections,
      mixed: {
        type: "page",
        source: [
          { cwd: "../../shared", include: "*.md" },
          { repository: "https://github.com/org/docs", include: "**/*.md" },
          { cwd: "docs", include: "*.md" },
        ],
      },
      guides: { type: "page", loader: glob({ pattern: "*.md", base: "../../guides", exclude: ["skip.md"] }) },
      remote: { type: "data", loader: { name: "remote", load: async () => {} } },
      posts: { type: "page", store: "db" },
    },
  }
  expect(sourceDirs(config, root)).toEqual([
    { dir: join(root, "content"), files: ["blog/*.md"] },
    { dir: join(root, "content"), files: ["blog/.navigation.{yml,yaml}"] },
    { dir: join(root, "content/docs"), files: ["**/*.md"] },
    { dir: join(root, "content/docs"), files: ["**/.navigation.{yml,yaml}"] },
    { dir: join(root, "content"), files: ["people/*.yml"] },
    { dir: join(root, "../shared"), files: ["*.md"] },
    { dir: join(root, "content/docs"), files: ["*.md"] },
    { dir: join(root, "../guides"), files: ["*.md", "!skip.md"] },
  ])
  expect(collectionsOf(config, root, join(root, "../shared/a.md"))).toEqual(["mixed"])
  expect(collectionsOf(config, root, join(root, "../guides/a.md"))).toEqual(["guides"])
  expect(collectionsOf(config, root, join(root, "../guides/skip.md"))).toEqual([])
})

test("the ids of a saved file are its stem, and <stem>/<n> for each item of an array file", () => {
  const entries = [
    { collection: "people", id: "people/team/0", stem: "people/team", extension: "yml" },
    { collection: "people", id: "people/team/1", stem: "people/team", extension: "yml" },
    { collection: "people", id: "people/ada", stem: "people/ada", extension: "yml" },
  ]
  expect(fileIds(CONFIG.collections.people!, root, join(root, "content/people/team.yml"), entries)).toEqual([
    "people/team/0",
    "people/team/1",
  ])
  expect(fileIds(CONFIG.collections.people!, root, join(root, "content/people/notes.txt"), entries)).toEqual([])
})

test("changed ids are the added, changed and removed entries", () => {
  const entry = (id: string, title: string): ContentEntry => ({
    collection: "blog",
    id,
    stem: id,
    extension: "md",
    title,
  })
  expect(
    changedIds(
      [entry("a", "A"), entry("b", "B"), entry("c", "C")],
      [entry("a", "A"), entry("b", "B2"), entry("d", "D")],
    ),
  ).toEqual(["b", "d", "c"])
})

test("a saved Markdown file re-parses only its entry and sends content:update with its collection and id", async () => {
  await files({
    "content/blog/a.md": "---\ndate: x\ntitle: A\n---\n\nA.\n",
    "content/blog/b.md": "---\ndate: x\ntitle: B\n---\n\nB.\n",
  })
  const parsed: string[] = []
  const index = devIndex(CONFIG, parsed)
  await index.read()
  parsed.length = 0
  const { updates, failures, changed } = updater(index)
  await files({ "content/blog/b.md": "---\ndate: x\ntitle: B2\n---\n\nB.\n" })
  await changed("content/blog/b.md")
  expect(parsed).toEqual(["---\ndate: x\ntitle: B2\n---\n\nB.\n"])
  expect(updates).toEqual([{ collection: "blog", id: "blog/b" }])
  expect(failures).toEqual([])
  expect((await index.read()).blog!.map((entry) => entry.title)).toEqual(["A", "B2"])
})

test("an added and a removed file each send their id; a file outside every collection sends nothing", async () => {
  await files({ "content/blog/a.md": "---\ndate: x\n---\n\nA.\n" })
  const index = devIndex(CONFIG)
  await index.read()
  const { updates, changed } = updater(index)
  await files({ "content/blog/new.md": "---\ndate: x\n---\n\nNew.\n" })
  await changed("content/blog/new.md")
  await rm(join(root, "content/blog/a.md"))
  await changed("content/blog/a.md")
  expect(changed("app/pages/index.tsx")).toBeUndefined()
  expect(updates).toEqual([
    { collection: "blog", id: "blog/new" },
    { collection: "blog", id: "blog/a" },
  ])
  expect((await index.read()).blog!.map((entry) => entry.id)).toEqual(["blog/new"])
})

test("saves during a slow parse wait and are read together once; the last write wins", async () => {
  await files({ "content/blog/a.md": "---\ndate: x\ntitle: One\n---\n" })
  let release!: () => void
  const gate = new Promise<void>((resolve) => (release = resolve))
  let started!: () => void
  const parsing = new Promise<void>((resolve) => (started = resolve))
  const parsed: string[] = []
  const index = devIndex(CONFIG, parsed, (source) => (source.includes("Two") ? (started(), gate) : Promise.resolve()))
  await index.read()
  parsed.length = 0
  const { updates, changed } = updater(index)
  await files({ "content/blog/a.md": "---\ndate: x\ntitle: Two\n---\n" })
  const first = changed("content/blog/a.md")
  await parsing
  await files({ "content/blog/a.md": "---\ndate: x\ntitle: Three\n---\n" })
  expect(changed("content/blog/a.md")).toBe(first)
  await files({ "content/blog/a.md": "---\ndate: x\ntitle: Four\n---\n" })
  expect(changed("content/blog/a.md")).toBe(first)
  release()
  await first
  expect(parsed).toEqual(["---\ndate: x\ntitle: Two\n---\n", "---\ndate: x\ntitle: Four\n---\n"])
  expect((await index.read()).blog![0]!.title).toBe("Four")
  expect(updates).toEqual([
    { collection: "blog", id: "blog/a" },
    { collection: "blog", id: "blog/a" },
  ])
})

test("a schema error keeps the last good entries and reports the file and field; the fix sends the update", async () => {
  await files({ "content/blog/a.md": "---\ndate: x\ntitle: Good\n---\n" })
  const index = devIndex(CONFIG)
  await index.read()
  const { updates, failures, fixes, errors, changed } = updater(index)
  await files({ "content/blog/a.md": "---\ntitle: Bad\n---\n" })
  await changed("content/blog/a.md")
  const failure = {
    collection: "blog",
    file: "content/blog/a.md",
    message: diagnostic(
      {
        code: "HAMUR_E5344",
        message: "The entry fails its collection schema:\ncontent/blog/a.md: date: Expected string",
      },
      {},
    ),
  }
  expect(failures).toEqual([failure])
  expect(errors()).toEqual([failure])
  expect(updates).toEqual([])
  expect((await index.read()).blog![0]!.title).toBe("Good")
  await files({ "content/blog/a.md": "---\ndate: x\ntitle: Good\n---\n" })
  await changed("content/blog/a.md")
  expect(updates).toEqual([{ collection: "blog", id: "blog/a" }])
  expect(fixes).toEqual([{ collection: "blog", file: "content/blog/a.md" }])
  expect(errors()).toEqual([])
})

test("an error stays on the file that has it while another file of the collection is saved, and a broken new file that is deleted is fixed", async () => {
  await files({ "content/blog/a.md": "---\ndate: x\n---\n", "content/blog/b.md": "---\ndate: x\n---\n" })
  const index = devIndex(CONFIG)
  await index.read()
  const { failures, fixes, errors, changed } = updater(index)
  await files({ "content/blog/new.md": "---\ntitle: New\n---\n" })
  await changed("content/blog/new.md")
  await files({ "content/blog/b.md": "---\ndate: y\n---\n" })
  await changed("content/blog/b.md")
  expect(failures.map((failure) => failure.file)).toEqual(["content/blog/new.md", "content/blog/new.md"])
  expect(fixes).toEqual([])
  expect(errors().map((error) => error.file)).toEqual(["content/blog/new.md"])
  await rm(join(root, "content/blog/new.md"))
  await changed("content/blog/new.md")
  expect(fixes).toEqual([{ collection: "blog", file: "content/blog/new.md" }])
  expect(errors()).toEqual([])
})

test("in dev the store reads each collection from its dev file with no cache", () => {
  const text = storeModule({ collections: { blog: { type: "page", source: "blog/*.md" } } }, "/x/store.ts", {
    module: "/x/dev-store.ts",
    buildDir: "/app/.hamur",
  })
  expect(text).toBe(
    [
      'import { createStore } from "/x/store.ts";',
      'import { devChunk } from "/x/dev-store.ts";',
      "",
      "export default createStore({",
      `  "blog": {"type":"page","expose":true, load: devChunk(${JSON.stringify(join("/app/.hamur/content/dev/blog.json"))}) },`,
      "}, { cache: false });",
      "",
    ].join("\n"),
  )
})

test('in dev a "local" chunk and a search index are fetched from the dev route', () => {
  const client = clientModule(
    { collections: { blog: { type: "page", source: "blog/*.md" } } },
    "local",
    "/x/dev-client.ts",
  )
  expect(client).toContain('import { devLoad } from "/x/dev-client.ts";')
  expect(client).toContain('load: devLoad("/_hamur/content/dev/chunks/blog.json")')
  expect(
    clientModule({ collections: { blog: { type: "page", source: "blog/*.md" } } }, "api", "/x/dev-client.ts"),
  ).not.toContain("devLoad")
  expect(searchModule(["blog"], "/x/dev-client.ts")).toBe(
    [
      'import { devLoad } from "/x/dev-client.ts";',
      "",
      "export default {",
      '  "blog": devLoad("/_hamur/content/dev/search/blog.json"),',
      "};",
      "",
    ].join("\n"),
  )
})

test("the modules a dev page loads reach no node:, bun or server module", async () => {
  const seen = new Set<string>()
  const bad: string[] = []
  const visit = async (file: string): Promise<void> => {
    if (seen.has(file)) return
    seen.add(file)
    for (const { path: specifier } of new Bun.Transpiler({ loader: "ts" }).scanImports(await Bun.file(file).text())) {
      if (/^(node:|bun:|bun$|hamur\/server|hamur\/kit|#hamur\/content\/store)/.test(specifier))
        bad.push(`${file}: ${specifier}`)
      else if (specifier.startsWith(".")) await visit(Bun.resolveSync(specifier, dirname(file)))
    }
  }
  await visit(join(import.meta.dir, "../runtime/dev-plugin.ts"))
  await visit(join(import.meta.dir, "../runtime/dev-client.ts"))
  expect(bad).toEqual([])
})

test("refresh runs a loader collection again and sends content:update for each changed id; a failing loader is reported on content.config.ts", async () => {
  let title: string | Error = "One"
  const config: ContentConfig = {
    collections: {
      remote: {
        type: "data",
        loader: {
          name: "remote",
          load: async ({ store }) => {
            if (title instanceof Error) throw title
            store.set({ id: "a", data: { title } })
          },
        },
      },
    },
  }
  const index = devIndex(config)
  await index.read()
  const updates: ContentUpdate[] = []
  const failures: ContentFailure[] = []
  const instance = createContentUpdater({
    config,
    rootDir: root,
    index,
    update: (update) => void updates.push(update),
    fail: (failure) => void failures.push(failure),
    fixed: () => {},
  })
  title = "Two"
  await instance.refresh(["remote"])
  expect(updates).toEqual([{ collection: "remote", id: "a" }])
  expect((await index.read()).remote![0]).toMatchObject({ id: "a", title: "Two" })
  title = new Error("CMS is down")
  await instance.refresh(["remote"])
  expect(failures).toEqual([
    {
      collection: "remote",
      file: "content.config.ts",
      message: diagnostic({ code: "HAMUR_E5353", message: 'content: loader "remote" failed: CMS is down' }, {}),
    },
  ])
  await instance.refresh([])
})

test("refresh of every collection, or of one of rows only, reads no rows and reports nothing: the rows are read at run time", async () => {
  const config: ContentConfig = {
    collections: { ...CONFIG.collections, posts: { type: "page", store: "db" } },
  }
  await files({ "content/blog/a.md": '---\ndate: "2026-01-01"\n---\n# A\n' })
  const index = devIndex(config)
  expect(Object.keys(await index.read())).not.toContain("posts")
  const updates: ContentUpdate[] = []
  const failures: ContentFailure[] = []
  const instance = createContentUpdater({
    config,
    rootDir: root,
    index,
    update: (update) => void updates.push(update),
    fail: (failure) => void failures.push(failure),
    fixed: () => {},
  })
  await instance.refresh(Object.keys(config.collections))
  await instance.refresh(["posts"])
  expect(failures).toEqual([])
  expect(updates).toEqual([])
  expect(Object.keys(await index.read())).not.toContain("posts")
})

test("the dev route serves the chunk of a collection the index holds, never one of rows only, and a search index only where one is built, rows only included", () => {
  const config: ContentConfig = {
    collections: {
      ...CONFIG.collections,
      hidden: { type: "data", source: "hidden/*.yml", expose: false },
      posts: { type: "page", store: "db" },
    },
  }
  expect(devRouteServes(config, "chunks", "blog", [])).toBe(true)
  expect(devRouteServes(config, "search", "blog", [])).toBe(false)
  expect(devRouteServes(config, "search", "blog", ["blog"])).toBe(true)
  expect(devRouteServes(config, "chunks", "posts", [])).toBe(false)
  expect(devRouteServes(config, "search", "posts", [])).toBe(false)
  expect(devRouteServes(config, "search", "posts", ["posts"])).toBe(true)
  expect(devRouteServes(config, "chunks", "hidden", [])).toBe(false)
  expect(devRouteServes(config, "chunks", "nope", [])).toBe(false)
})

test("the dev route serves no chunk of a closed collection", () => {
  const closed: ContentConfig = { collections: { guides: { type: "page", source: "g/*.md", read: "signedIn" } } }
  expect(devRouteServes(closed, "chunks", "guides", [])).toBe(false)
  expect(devRouteServes(closed, "search", "guides", ["guides"])).toBe(false)
})
