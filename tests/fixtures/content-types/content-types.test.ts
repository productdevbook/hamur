import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../utils/app.ts"
import { restoreFixtureAfterEach } from "../../utils/restore.ts"

const REPO = join(import.meta.dir, "../../..")
const HAMUR = join(REPO, "packages/hamur/bin/hamur.ts")
let root: string

async function run(cmd: string[]) {
  const proc = Bun.spawn(cmd, { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { output: stdout + stderr, code }
}

const tsc = () => run([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-b"])
const read = (file: string) => Bun.file(join(root, file)).text()

beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "hamur-content-types-")))
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (path) => !/(^|[\\/])(node_modules|\.hamur)$|\.test\.ts$/.test(path),
  })
  await linkPackages(root)
  await mkdir(join(root, "node_modules/@types"), { recursive: true })
  // preserveSymlinks keeps resolution inside the temp root, so the @types/bun chain is linked there too.
  const typesBun = await realpath(join(REPO, "node_modules/@types/bun"))
  const bunTypes = await realpath(join(typesBun, "../../bun-types"))
  const typesNode = await realpath(join(bunTypes, "../@types/node"))
  await symlink(typesBun, join(root, "node_modules/@types/bun"))
  await symlink(bunTypes, join(root, "node_modules/bun-types"))
  await symlink(typesNode, join(root, "node_modules/@types/node"))
  await symlink(await realpath(join(typesNode, "../../undici-types")), join(root, "node_modules/undici-types"))
  const typegen = await run([process.execPath, HAMUR, "typegen", root])
  expect({ code: typegen.code, output: typegen.output }).toEqual({ code: 0, output: expect.any(String) })
})

afterAll(() => rm(root, { recursive: true, force: true }))

restoreFixtureAfterEach(
  () => root,
  () => run([process.execPath, HAMUR, "typegen", root]),
)

test("typegen writes content.d.ts with one item type per collection", async () => {
  const types = await read(".hamur/types/content.d.ts")
  expect(types).toContain(`declare module "@hamur/content"`)
  for (const name of ["blog", "authors", "notes"])
    expect(types).toContain(`${name}: CollectionItemOf<(typeof config)["collections"]["${name}"]>;`)
  expect(types).toContain(`import type config from "../../content.config.ts";`)
  for (const name of ["news", "shop"])
    expect(types).toContain(`    ${name}: (typeof config)["collections"]["${name}"];`)
  expect(types).not.toContain(`CollectionItemOf<(typeof config)["collections"]["news"]>`)
  expect(await read(".hamur/types/hamur.d.ts")).toContain(`/// <reference path="./content.d.ts" />`)
}, 120_000)

test("queryCollection, where, order and select take the collection's names and fields, on the client and the server; getLiveCollection and getLiveEntry take the live names, filters and data types", async () => {
  expect(await tsc()).toEqual({ output: "", code: 0 })
}, 120_000)

test("a schema's JSON Schema is the editor schema of its collection, and schemas.json maps the schema files to the globs", async () => {
  const { AUTHOR_SCHEMA, POST_SCHEMA } = (await import(join(root, "content.config.ts"))) as {
    AUTHOR_SCHEMA: unknown
    POST_SCHEMA: unknown
  }
  expect(JSON.parse(await read(".hamur/content/schemas/authors.schema.json"))).toEqual(AUTHOR_SCHEMA)
  expect(JSON.parse(await read(".hamur/content/schemas/blog.schema.json"))).toEqual(POST_SCHEMA)
  expect(await Bun.file(join(root, ".hamur/content/schemas/notes.schema.json")).exists()).toBe(false)
  expect(JSON.parse(await read(".hamur/content/schemas.json"))).toEqual({
    ".hamur/content/schemas/authors.schema.json": ["content/authors/*.json"],
    ".hamur/content/schemas/blog.schema.json": ["content/blog/**/*.md"],
  })
}, 120_000)

test("without the item types the API takes any name and field", async () => {
  await rm(join(root, "app/strict.ts"))
  await Bun.write(join(root, ".hamur/types/content.d.ts"), "export {};\n")
  await Bun.write(
    join(root, "server/first-date.ts"),
    `import { queryCollection } from "@hamur/content/server";
import { defineHandler } from "hamur/server";

export const firstDate = defineHandler({
  route: "/api/loose",
  method: "GET",
  handler: async (_, { event }) => {
    const first = await queryCollection(event, "anything").where("whatever", "=", 1).order("else", "ASC").select("x").first();
    const typed = await queryCollection<{ title: string }>(event, "blog").first();
    return { id: first?.id, title: typed?.title };
  },
});
`,
  )
  expect(await tsc()).toEqual({ output: "", code: 0 })
}, 120_000)
