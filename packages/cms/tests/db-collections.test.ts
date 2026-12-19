import { afterEach, expect, test } from "bun:test"
import { mkdir, readdir, readFile, symlink } from "node:fs/promises"
import { join, relative } from "node:path"
import { diagnostic } from "hamur/kit"
import { build } from "../../hamur/src/build/build.ts"
import { createContext } from "../../hamur/src/build/context.ts"
import { addBuildLogSink } from "../../hamur/src/log/index.ts"
import { createApp, type FakeApp } from "../../../tests/utils/app.ts"
import { png } from "../../../tests/utils/png.ts"
import { openFsDriver } from "../../blob/src/drivers/fs.ts"
import { createBlobStore } from "../../blob/src/runtime/store.ts"
import { openSqlite } from "../../../tests/utils/sqlite.ts"
import { runDbCommand } from "../../db/src/cli.ts"
import { dbStore } from "../../content/src/runtime/server-store.ts"
import { searchIndexOf } from "../../content/src/runtime/search-index.ts"
import { HAMUR_W7129 } from "../src/diagnostics/HAMUR_W7129.ts"

const PACKAGES = join(import.meta.dir, "../..")
const FIXTURE = join(import.meta.dir, "fixtures/db-collections")
const TIMEOUT = 120_000
const apps: FakeApp[] = []

afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

async function fixtureFiles(dir = FIXTURE): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true }))
    if (entry.isFile()) {
      const path = join(entry.parentPath, entry.name)
      files[relative(FIXTURE, path).split("\\").join("/")] = await readFile(path, "utf8")
    }
  return files
}

interface Setup {
  content?: string
  cms?: boolean
  config?: string
  /** The options of `blob()`, with `BLOBS` the path of `.data/blob`. */
  blob?: string
  files?: Record<string, string>
  /** The `default` connection, with `DATABASE` the path of `.data/site.sqlite` and `DEV` of `.data/dev.sqlite`. */
  connection?: string
}

/** The fixture on the html adapter, with `content(<content>)`, a sqlite `db()`, `auth()`, `blob()` and `cms()`, and `config` beside `use`. */
async function appOf({
  content = "",
  cms = true,
  config = "",
  blob = "",
  files = {},
  connection = '{ connector: "bun-sqlite", path: DATABASE }',
}: Setup): Promise<FakeApp> {
  const imports = ["content", "db", "auth", "blob", "cms"]
    .map((name) => `import ${name} from ${JSON.stringify(join(PACKAGES, name, "src/index.ts"))}`)
    .join("\n")
  const use = [
    `content(${content})`,
    `db({ connections: { default: ${connection} } })`,
    "auth()",
    `blob(${blob})`,
    ...(cms ? [`cms(${/preset: "[^"]*static"/.test(config) ? '{ admin: { deployment: "separate" } }' : ""})`] : []),
  ]
  const app = await createApp({ ...(await fixtureFiles()), ...files })
  apps.push(app)
  await app.write(
    "hamur.config.ts",
    `${imports}
import { defineConfig } from ${JSON.stringify(join(PACKAGES, "hamur/src/config/use.ts"))}
const DATABASE = ${JSON.stringify(join(app.root, ".data/site.sqlite"))}
const BLOBS = ${JSON.stringify(join(app.root, ".data/blob"))}
const DEV = ${JSON.stringify(join(app.root, ".data/dev.sqlite"))}
export default defineConfig(() => ({ framework: "html", ${config} use: [${use.join(", ")}] }))`,
  )
  await mkdir(join(app.root, "node_modules/@hamur"), { recursive: true })
  await symlink(join(PACKAGES, "adapter-html"), join(app.root, "node_modules/@hamur/adapter-html"))
  return app
}

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => "",
    (error: Error) => error.message,
  )

const LLMS = '{ llms: { title: "Site", sections: [{ title: "Docs", collection: "docs" }] } }'
const SITE = 'site: { url: "https://a.test" },'

const REFUSALS: Array<[string, Setup, string, string]> = [
  [
    "without cms()",
    { cms: false },
    "HAMUR_E5392",
    'collection "docs" has store: "db", which @hamur/cms provides; add cms() to use',
  ],
  [
    "without cms() and with content.raw",
    { cms: false, content: "{ raw: true }" },
    "HAMUR_E5392",
    'collection "docs" has store: "db", which @hamur/cms provides; add cms() to use',
  ],
  [
    "without cms() and with a content.llms section over it",
    { cms: false, content: LLMS, config: SITE },
    "HAMUR_E5392",
    'collection "docs" has store: "db", which @hamur/cms provides; add cms() to use',
  ],
  [
    'clientQuery "local"',
    { content: '{ clientQuery: "local" }' },
    "HAMUR_E5393",
    'content.clientQuery "local" cannot serve collection "docs", which has store: "db"; its rows are read at run time',
  ],
  [
    "search",
    { content: '{ search: { collections: ["docs"] } }' },
    "HAMUR_E5394",
    'content.search.collections[0] "docs" has store: "db"; @hamur/cms builds its search index at run time',
  ],
  [
    "prerender",
    { content: "{ prerender: true }" },
    "HAMUR_E5397",
    'content.prerender cannot prerender collection "docs", which has store: "db"; a prerendered file never shows a publish',
  ],
]

test.each(REFUSALS)(
  "on a server preset, %s fails the build",
  async (_, setup, code, message) => {
    const app = await appOf(setup)
    expect(await failure(createContext({ rootDir: app.root }))).toBe(diagnostic({ code, message }, {}))
  },
  TIMEOUT,
)

test(
  "on a server preset content.raw and a content.llms section over a db collection write the server templates for @hamur/cms",
  async () => {
    const sections = '[{ title: "Blog", collection: "blog" }, { title: "Docs", collection: "docs" }]'
    const app = await appOf({
      content: `{ raw: "body", llms: { title: "Site", sections: ${sections} } }`,
      config: SITE,
    })
    const hamur = await createContext({ rootDir: app.root })
    const llms = await hamur.vfs.source("#hamur/content/llms", "server")
    expect(llms).toContain('export const raw = "body";')
    expect(llms).toContain('export const title = "Site";')
    expect(llms).toContain(
      'export const sections = [{"title":"Blog","collection":"blog","entries":[{"collection":"blog","id":"blog/a","path":"/blog/a","title":"A post","description":"Written in a file."}]},{"title":"Docs","collection":"docs"}];',
    )
    const full = await hamur.vfs.source("#hamur/content/llms-full", "server")
    expect(full).toBe('export default {"blog\\u0000blog/a":"# A post\\n\\nWritten in a file."};\n')
    const plain = await createContext({ rootDir: (await appOf({ content: `{ raw: true }` })).root })
    expect(await plain.vfs.source("#hamur/content/llms", "server")).toBe(
      "export const raw = true;\nexport const title = undefined;\nexport const description = undefined;\nexport const sections = [];\n",
    )
    expect(await plain.vfs.source("#hamur/content/llms-full", "server")).toBe("export default {};\n")
  },
  TIMEOUT,
)

test(
  "on a server preset a route prerendered through routeRules that reads a db collection fails the prerender",
  async () => {
    const server = JSON.stringify(join(PACKAGES, "content/src/server/index.ts"))
    const app = await appOf({
      config: 'routeRules: { "/api/docs": { prerender: true } },',
      files: {
        "GET /api/docs": `import { queryCollection } from ${server};\nexport default (event) => queryCollection(event, "docs").all();`,
      },
    })
    const hamur = await createContext({ rootDir: app.root })
    expect(await failure(build(hamur))).toContain("/api/docs: 500")
  },
  TIMEOUT,
)

const QUERY = JSON.stringify(join(PACKAGES, "content/src/server/index.ts"))

test.each([
  [
    "a cached function",
    `import { queryCollection } from ${QUERY};
import { defineCachedFunction, useEvent } from "hamur/server";
const docs = defineCachedFunction(() => queryCollection(useEvent(), "docs").all(), { maxAge: 60, getKey: () => "docs" });
export default () => docs();`,
  ],
  ["an in-process $fetch", `import { $fetch } from "hamur/server";\nexport default () => $fetch("/api/rows");`],
])(
  "on a server preset a prerendered route whose %s reads a db collection fails the prerender",
  async (_, source) => {
    const app = await appOf({
      config: 'routeRules: { "/api/docs": { prerender: true } },',
      files: {
        "GET /api/docs": source,
        "GET /api/rows": `import { queryCollection } from ${QUERY};\nexport default (event) => queryCollection(event, "docs").all();`,
      },
    })
    const hamur = await createContext({ rootDir: app.root })
    expect(await failure(build(hamur))).toContain("/api/docs: 500")
  },
  TIMEOUT,
)

/** A published page, a draft and a page of another tenant, in the migrated CMS tables. */
async function seed(root: string): Promise<void> {
  const db = openSqlite(join(root, ".data/site.sqlite"))
  const now = new Date().toISOString()
  const body = JSON.stringify(["root", {}, ["p", {}, "Written in the admin."]])
  const insert = db.prepare(
    "insert into cms_entries (tenant_id, id, collection, path, status, data, body, published_at, created_at, updated_at) values (?, ?, 'docs', ?, ?, ?, ?, ?, ?, ?)",
  )
  for (const [tenant, id, status] of [
    ["base", "a", "published"],
    ["base", "b", "draft"],
    ["other", "c", "published"],
  ] as const) {
    const path = `/docs/${id}`
    const data = JSON.stringify({ collection: "docs", id, stem: id, extension: "", path, title: `Doc ${id}` })
    insert.run(tenant, id, path, status, data, body, status === "published" ? now : null, now, now)
  }
  db.close()
}

test(
  "on the static preset a build on a fresh database applies the migrations to the dev connection before it reads the rows",
  async () => {
    const app = await appOf({
      content: `{ raw: true, prerender: false, ${LLMS.slice(1, -1)} }`,
      config: `preset: "static", ${SITE}`,
      connection: '{ connector: "bun-sqlite", path: DATABASE, dev: { connector: "bun-sqlite", path: DEV } }',
    })
    await mkdir(join(app.root, ".data"), { recursive: true })
    await build(await createContext({ rootDir: app.root }))
    const output = join(app.root, ".output/public")
    expect(await Bun.file(join(output, "llms.txt")).text()).not.toContain("/docs/")
    const dev = openSqlite(join(app.root, ".data/dev.sqlite"))
    try {
      expect(dev.query("select count(*) as n from cms_entries").get()).toEqual({ n: 0 })
    } finally {
      dev.close()
    }
  },
  TIMEOUT,
)

const CLOSING_CLIENT = `import { Database } from "bun:sqlite"
import { join } from "node:path"

export default () => {
  const db = new Database(join(process.cwd(), ".data/site.sqlite"), { create: true })
  const query = async (text: string, params: never[]) => {
    const statement = db.query(text)
    return /^\\s*(select|with)\\b/i.test(text) ? { rows: statement.all(...params) } : { rows: [], changes: statement.run(...params).changes }
  }
  return {
    query,
    reserve: async () => ({ query, release() {} }),
    async end() {
      db.close()
      await Bun.write(join(process.cwd(), ".data/ended"), "")
    },
  }
}
`

test(
  "on the static preset the connection the build opened to read the rows ends at close, as after a failed build",
  async () => {
    const app = await appOf({
      content: "{ prerender: false }",
      config: `preset: "static", ${SITE}`,
      connection: '{ connector: "client", dialect: "sqlite", client: "./server/db/client.ts" }',
      files: { "server/db/client.ts": CLOSING_CLIENT },
    })
    await mkdir(join(app.root, ".data"), { recursive: true })
    const cwd = process.cwd()
    process.chdir(app.root)
    try {
      const migrating = await createContext({ rootDir: app.root, dev: true })
      expect(await runDbCommand({ command: "migrate", out: () => {} }, migrating)).toBe(0)
      await migrating.hooks.callHook("close")
      const ended = Bun.file(join(app.root, ".data/ended"))
      await ended.delete()
      const hamur = await createContext({ rootDir: app.root })
      expect(await dbStore()!.query("docs", {})).toEqual([])
      expect(await ended.exists()).toBe(false)
      await hamur.hooks.callHook("close")
      expect(await ended.exists()).toBe(true)
    } finally {
      process.chdir(cwd)
    }
  },
  TIMEOUT,
)

test(
  "on the static preset a fresh database reads no row until the build: hamur dev and hamur db start, migrate runs, and the build writes the base site's published rows as files",
  async () => {
    const app = await appOf({
      content: `{ raw: true, prerender: false, search: { collections: ["docs"] }, ${LLMS.slice(1, -1)} }`,
      config: `preset: "static", ${SITE}`,
    })
    await mkdir(join(app.root, ".data"), { recursive: true })
    const dev = await createContext({ rootDir: app.root, dev: true })
    const command = await createContext({ rootDir: app.root, dev: false })
    expect(await dev.vfs.source("#hamur/content/store", "server")).toContain(
      '"docs": {"type":"page","expose":true,"store":"db"},',
    )
    expect(await dev.vfs.source("#hamur/content/client", "client")).toContain('"docs": {"type":"page","expose":true},')
    expect(await dev.vfs.source("#hamur/content/search-index/docs.json", "server")).toBe(
      JSON.stringify(searchIndexOf([])),
    )
    const lines: string[] = []
    expect(await runDbCommand({ command: "migrate", out: (line) => lines.push(line) }, dev)).toBe(0)
    expect(lines.at(-1)).toMatch(/^\d+ migrations? applied to "default"$/)
    await Promise.all([dev.hooks.callHook("close"), command.hooks.callHook("close")])
    await seed(app.root)
    const hamur = await createContext({ rootDir: app.root })
    await build(hamur)
    const output = join(app.root, ".output/public")
    const llms = await Bun.file(join(output, "llms.txt")).text()
    expect(llms).toContain("[Doc a](https://a.test/docs/a)")
    expect(llms).not.toContain("/docs/b")
    expect(llms).not.toContain("/docs/c")
    expect(await Bun.file(join(output, "docs/a.md")).text()).toBe("Written in the admin.\n")
    expect(await Bun.file(join(output, "docs/b.md")).exists()).toBe(false)
  },
  TIMEOUT,
)

test.each([
  ["static", false],
  ["netlify-static", true],
])(
  "a %s build writes the media files its pages and its collections name, and no other; a file that could run as a page only where the host sends it as a download",
  async (preset, downloads) => {
    const server = JSON.stringify(join(PACKAGES, "cms/src/server/index.ts"))
    const idOf = (n: number) => `0b6f2f5e-31a0-4d52-9d5b-1c1e6c1a000${n}`
    const [named, shown, unused, drawing, page, paper] = [1, 2, 3, 4, 5, 6].map(idOf)
    const text = (value: string) => new TextEncoder().encode(value)
    const stored: Array<[id: string, type: string, extension: string, bytes: Uint8Array]> = [
      [named!, "image/png", "png", png(1, 1)],
      [shown!, "image/png", "png", png(2, 1)],
      [unused!, "image/png", "png", png(3, 1)],
      [
        drawing!,
        "image/svg+xml",
        "svg",
        text('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
      ],
      [page!, "text/html", "bin", text("<script>alert(1)</script>")],
      [paper!, "application/pdf", "pdf", text("%PDF-1.7")],
    ]
    const app = await appOf({
      content: `{ raw: true, prerender: false, ${LLMS.slice(1, -1)} }`,
      config: `preset: "${preset}", ${SITE} routeRules: { "/api/cover": { prerender: true } },`,
      blob: '{ driver: "fs", base: BLOBS }',
      files: {
        "GET /api/cover": `import { useMedia } from ${server};\nexport default (event) => useMedia(event, "${shown}");`,
      },
    })
    await mkdir(join(app.root, ".data"), { recursive: true })
    const dev = await createContext({ rootDir: app.root, dev: true })
    expect(await runDbCommand({ command: "migrate", out: () => {} }, dev)).toBe(0)
    await dev.hooks.callHook("close")
    await seed(app.root)
    const driver = openFsDriver({ driver: "fs", base: join(app.root, ".data/blob") }, () => undefined)
    const blobs = createBlobStore(async () => driver)
    const db = openSqlite(join(app.root, ".data/site.sqlite"))
    const now = new Date().toISOString()
    for (const [id, type, , bytes] of stored) {
      await blobs.put(`base/.media/${id}`, bytes, { contentType: type })
      db.prepare(
        "insert into cms_media (tenant_id, id, key, name, type, bytes, width, height, status, created_at) values ('base', ?, ?, ?, ?, 1, 1, 1, 'ready', ?)",
      ).run(id, `base/.media/${id}`, id, type, now)
    }
    const image = (id?: string) => ["img", { src: `/_hamur/cms/media/${id}`, alt: "" }]
    db.prepare("update cms_entries set body = ? where id = 'a'").run(
      JSON.stringify(["root", {}, ["p", {}, image(named), image(drawing), image(page), image(paper)]]),
    )
    db.close()
    const lines: string[] = []
    const remove = addBuildLogSink({ write: (record) => void lines.push(record.msg) })
    try {
      await build(await createContext({ rootDir: app.root }))
    } finally {
      remove()
    }
    const output = join(app.root, ".output/public")
    const cover = (await Bun.file(join(output, "api/cover")).json()) as { url: string }
    expect(cover.url).toBe(`/_hamur/cms/media/${shown}.1.png`)
    const written = stored.filter(([id]) => id !== unused && (downloads || (id !== drawing && id !== page)))
    const media = join(output, "_hamur/cms/media")
    expect((await readdir(media)).toSorted()).toEqual(written.map(([id, , extension]) => `${id}.1.${extension}`))
    for (const [id, , extension, bytes] of written)
      expect(await Bun.file(join(media, `${id}.1.${extension}`)).bytes()).toEqual(new Uint8Array(bytes))
    const left = diagnostic(HAMUR_W7129, {
      files: `/_hamur/cms/media/${drawing}.1.svg, /_hamur/cms/media/${page}.1.bin`,
      preset,
    })
    expect(lines.filter((line) => line.includes("HAMUR_W7129"))).toEqual(downloads ? [] : [left])
    const headers = Bun.file(join(output, "_headers"))
    if (downloads) expect(await headers.text()).toContain("/_hamur/cms/media/*\n  content-disposition: attachment")
  },
  TIMEOUT,
)
