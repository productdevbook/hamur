import { afterEach, beforeEach, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { lstat, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { link } from "../../../../tests/utils/links.ts"
import type { HamurContext } from "../build/context.ts"
import { guardedPaths, withholdGuardedFiles, withholdsGuardedFiles } from "./access-rules.ts"
import { getPreset } from "./index.ts"

let root: string
let lines: string[]
const log = console.log

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-guarded-"))
  lines = []
  console.log = (line: string) => void lines.push(line)
})
afterEach(async () => {
  console.log = log
  await rm(root, { recursive: true, force: true })
})

const auth = { basicAuth: { username: "a", password: "b" } }

async function output(files: Record<string, string>, routeRules: Record<string, unknown>, preset = "vercel") {
  for (const [name, text] of Object.entries(files)) {
    const path = join(root, ".output/public", name)
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, text)
  }
  await mkdir(join(root, ".output/server"), { recursive: true })
  const hamur = {
    options: { outputDir: join(root, ".output"), preset, vercel: {}, app: { caseSensitive: true } },
    routeRules,
  } as unknown as HamurContext
  await withholdGuardedFiles(hamur, { name: preset })
  const table = (await import(`${join(root, ".output/server/guarded-files.mjs")}?${Math.random()}`)).default
  return { hamur, table }
}

const inPublic = (name: string) => existsSync(join(root, ".output/public", name))
const inGuarded = (name: string) => existsSync(join(root, ".output/server/guarded", name))

test("the presets whose platform serves public/ withhold guarded files; the servers and the static builds do not", () => {
  const withholds = (name: string) => withholdsGuardedFiles(getPreset(name))
  for (const name of [
    "vercel",
    "netlify",
    "netlify-edge",
    "cloudflare",
    "cloudflare-pages",
    "azure-swa",
    "aws-amplify",
  ])
    expect([name, withholds(name)]).toEqual([name, true])
  for (const name of ["bun", "node", "static", "netlify-static", "cloudflare-static"])
    expect([name, withholds(name)]).toEqual([name, false])
})

test("a public file, a prerendered page and its precompressed copy under the rule move to the server output", async () => {
  const { hamur, table } = await output(
    {
      "admin/secret.txt": "secret",
      "admin/index.html": "<p>admin</p>",
      "admin/index.html.br": "br",
      "open.txt": "open",
      "open.txt.br": "open br",
    },
    { "/admin/**": auth, "/admin": auth },
  )
  for (const name of ["admin/secret.txt", "admin/index.html", "admin/index.html.br"])
    expect([name, inPublic(name), inGuarded(name)]).toEqual([name, false, true])
  expect([inPublic("open.txt"), inPublic("open.txt.br"), inPublic("admin")]).toEqual([true, true, false])
  expect(Object.keys(table).toSorted()).toEqual(["admin/index.html", "admin/index.html.br", "admin/secret.txt"])
  expect(table["admin/index.html"]).toMatchObject({ size: 12, etag: expect.any(String), encodings: ["br"] })
  expect(table["admin/index.html"]).not.toHaveProperty("body")
  expect(table["admin/index.html.br"]).not.toHaveProperty("etag")
  expect(guardedPaths(hamur).toSorted()).toEqual(Object.keys(table).toSorted())
})

test("on a browser target the bytes go into the table and the file is deleted", async () => {
  const { table } = await output({ "admin/secret.txt": "secret" }, { "/admin/**": auth }, "cloudflare")
  expect([inPublic("admin/secret.txt"), inGuarded("admin/secret.txt")]).toEqual([false, false])
  expect(atob(table["admin/secret.txt"].body)).toBe("secret")
})

test("a build asset under a whole-site rule is guarded; a path a later rule lifts stays public", async () => {
  const { table } = await output(
    { "_hamur/app.js": "app", "open/a.txt": "a", "b.txt": "b" },
    { "/**": auth, "/open/**": { basicAuth: false } },
  )
  expect(Object.keys(table).toSorted()).toEqual(["_hamur/app.js", "b.txt"])
  expect(inPublic("open/a.txt")).toBe(true)
})

test("a file reached through a link to it or to its directory is guarded with its content, and what the link points to stays", async () => {
  const shared = join(root, "shared")
  for (const [name, text] of Object.entries({ "plan.txt": "plan", "deep/a.txt": "a", ".env": "x" })) {
    await mkdir(dirname(join(shared, name)), { recursive: true })
    await writeFile(join(shared, name), text)
  }
  await mkdir(join(root, "gone"))
  const open = join(root, ".output/public/open")
  const admin = join(root, ".output/public/admin")
  for (const dir of [open, admin]) await mkdir(dir, { recursive: true })
  await link(shared, join(shared, "loop"))
  await link(join(shared, "plan.txt"), join(admin, "plan.txt"))
  await link(shared, join(admin, "docs"))
  await link(join(root, "gone"), join(admin, "gone"))
  await rm(join(root, "gone"), { recursive: true })
  await link(shared, join(open, "docs"))
  const { table } = await output({}, { "/admin/**": auth })
  const names = ["admin/docs/deep/a.txt", "admin/docs/plan.txt", "admin/plan.txt"]
  expect(Object.keys(table).toSorted()).toEqual(names)
  for (const name of names) expect([name, inPublic(name), inGuarded(name)]).toEqual([name, false, true])
  const moved = join(root, ".output/server/guarded/admin/plan.txt")
  expect([(await lstat(moved)).isFile(), await readFile(moved, "utf8")]).toEqual([true, "plan"])
  expect(await readFile(join(shared, "plan.txt"), "utf8")).toBe("plan")
  expect([inPublic("open/docs/plan.txt"), inPublic("open/docs/.env"), inPublic("open/docs/loop")]).toEqual([
    true,
    false,
    false,
  ])
})

test("a link to a directory that holds the output is left out of the copy, and one to another directory of the output is copied", async () => {
  const outputDir = join(root, "dist")
  const at = (name: string) => join(outputDir, "public", name)
  for (const [path, text] of [
    [join(root, "notes/plan.txt"), "plan"],
    [at("admin/a.txt"), "a"],
    [at("v2/b.txt"), "b"],
  ] as const) {
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, text)
  }
  await link(root, join(root, "notes/repo"))
  await link(join(root, "notes"), at("docs"))
  await link(root, at("all"))
  await link(at("v2"), at("latest"))
  await withholdGuardedFiles(
    {
      options: { outputDir, preset: "vercel", vercel: {}, app: { caseSensitive: true } },
      routeRules: { "/admin/**": auth },
    } as unknown as HamurContext,
    { name: "vercel" },
  )
  expect(
    ["docs/plan.txt", "latest/b.txt", "docs/repo", "all", "admin/a.txt"].filter((name) => existsSync(at(name))),
  ).toEqual(["docs/plan.txt", "latest/b.txt"])
  expect((await lstat(at("docs"))).isSymbolicLink()).toBe(false)
  expect(await readFile(join(root, "notes/plan.txt"), "utf8")).toBe("plan")
})

test("a compressed file under a rule of its own is guarded where the file it is made of is public", async () => {
  const { table } = await output(
    { "files/dump.sql": "sql", "files/dump.sql.gz": "gz" },
    { "/files/:name(.*\\.gz)": auth },
  )
  expect([inPublic("files/dump.sql"), inPublic("files/dump.sql.gz")]).toEqual([true, false])
  expect(Object.keys(table)).toEqual(["files/dump.sql.gz"])
  expect(table["files/dump.sql.gz"]).toMatchObject({ size: 2, etag: expect.any(String) })
  expect(lines.filter((line) => line.includes("public file"))).toHaveLength(1)
})

test("a method key and an ipRestriction rule guard what a GET would meet", async () => {
  const { table } = await output(
    { "get/a.txt": "a", "post/a.txt": "b", "office/a.txt": "c" },
    {
      "GET /get/**": auth,
      "POST /post/**": auth,
      "/office/**": { ipRestriction: { allow: ["192.0.2.0/24"] } },
    },
  )
  expect(Object.keys(table).toSorted()).toEqual(["get/a.txt", "office/a.txt"])
  expect(inPublic("post/a.txt")).toBe(true)
})

test("each rule logs one line naming its files, five at most", async () => {
  const files = Object.fromEntries(Array.from({ length: 7 }, (_, n) => [`admin/f${n}.txt`, "x"]))
  await output(
    { ...files, "office/plan.txt": "p" },
    { "/admin/**": auth, "/office/**": { ipRestriction: { deny: ["10.0.0.0/8"] } } },
  )
  expect(lines.filter((line) => line.includes("public file"))).toEqual([
    '[hamur] Route rule "/admin/**" basicAuth guards 7 public files; the server answers them after the rule, not the vercel platform: /admin/f0.txt, /admin/f1.txt, /admin/f2.txt, /admin/f3.txt, /admin/f4.txt and 2 more',
    '[hamur] Route rule "/office/**" ipRestriction guards 1 public file; the server answers it after the rule, not the vercel platform: /office/plan.txt',
  ])
})

test("without an access rule the table is written empty and nothing moves", async () => {
  const { table } = await output({ "a.txt": "a" }, { "/api/**": { cors: true } })
  expect(table).toEqual({})
  expect(inPublic("a.txt")).toBe(true)
  expect(lines.filter((line) => line.includes("public file"))).toEqual([])
})
