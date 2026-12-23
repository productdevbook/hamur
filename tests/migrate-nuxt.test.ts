import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, readFile, rm, stat, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { run, type Io } from "../packages/hamur/src/cli/index.ts"
import { buildFixture } from "./utils/app.ts"

const FIXTURE = join(import.meta.dir, "fixtures/migrate-nuxt-in")
const EXPECTED = join(import.meta.dir, "fixtures/migrate-nuxt-report.md")
const OUT = join(import.meta.dir, "fixtures/migrate-nuxt-out")
const made: string[] = []

async function copy(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-nuxt-"))
  made.push(dir)
  await cp(FIXTURE, dir, { recursive: true })
  return dir
}

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

/** Every file below `dir` with its bytes. */
async function contents(dir: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  for (const path of (await readdir(dir, { recursive: true })).sort()) {
    if ((await stat(join(dir, path))).isFile())
      files[path.split("\\").join("/")] = await readFile(join(dir, path), "utf8")
  }
  return files
}

/** Every file below `dir` with its bytes and mtime. */
async function snapshot(dir: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {}
  for (const path of (await readdir(dir, { recursive: true })).sort()) {
    const info = await stat(join(dir, path))
    if (info.isFile()) files[path.split("\\").join("/")] = `${info.mtimeMs} ${await readFile(join(dir, path), "utf8")}`
  }
  return files
}

async function hamur(...args: string[]): Promise<{ code: number; out: string[]; err: string[] }> {
  const out: string[] = []
  const err: string[] = []
  const io: Io = { out: (line) => out.push(line), err: (line) => err.push(line) }
  return { code: await run(args, io), out, err }
}

test("hamur migrate nuxt writes tests/fixtures/migrate-nuxt-report.md byte for byte and nothing else", async () => {
  const dir = await copy()
  const before = await snapshot(dir)
  const { code, out, err } = await hamur("migrate", "nuxt", dir)
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out).toEqual([
    "hamur migrate nuxt: 75 uses in 21 files: 20 same, 48 manual, 7 none",
    "Wrote hamur-migration.md",
  ])
  expect(await readFile(join(dir, "hamur-migration.md"), "utf8")).toBe(await readFile(EXPECTED, "utf8"))
  const after = await snapshot(dir)
  delete after["hamur-migration.md"]
  expect(after).toEqual(before)
})

test("the agent format says how many uses need a hand edit instead of no problems", async () => {
  const dir = await copy()
  const { code, out } = await hamur("migrate", "nuxt", dir, "--format", "agent")
  expect(code).toBe(0)
  expect(out).toEqual([
    "hamur migrate: ok. 1 warning.",
    "warning hamur-migration.md 48 of 75 uses need a hand edit.",
    "hamur migrate nuxt: 75 uses in 21 files: 20 same, 48 manual, 7 none",
    "Wrote hamur-migration.md",
  ])
})

test("--dry-run prints the report and writes nothing", async () => {
  const dir = await copy()
  const before = await snapshot(dir)
  const { code, out } = await hamur("migrate", "nuxt", dir, "--dry-run")
  expect(code).toBe(0)
  expect(`${out.join("\n")}\n`).toBe(await readFile(EXPECTED, "utf8"))
  expect(await snapshot(dir)).toEqual(before)
})

test("a missing or unknown source, a missing directory and an app that is not Nuxt fail and write nothing", async () => {
  const empty = await mkdtemp(join(tmpdir(), "hamur-migrate-empty-"))
  made.push(empty)
  const cases: Array<[string[], number, string]> = [
    [
      ["migrate"],
      2,
      "HAMUR_E0199 hamur migrate needs a source it reads: nuxt, next, sveltekit, astro, qwik-city or config",
    ],
    [
      ["migrate", "remix"],
      2,
      'HAMUR_E0199 hamur migrate needs a source it reads (got "remix"): nuxt, next, sveltekit, astro, qwik-city or config',
    ],
    [["migrate", "nuxt", join(empty, "missing")], 1, `HAMUR_E0200 Directory not found: ${join(empty, "missing")}`],
    [
      ["migrate", "nuxt", empty],
      1,
      `HAMUR_E0201 ${empty} has no nuxt.config.* and no "nuxt" in package.json; is it a Nuxt app?`,
    ],
  ]
  for (const [args, exitCode, message] of cases) {
    const { code, err } = await hamur(...args)
    expect(code).toBe(exitCode)
    expect(err[0]).toStartWith(`error: ${message}\n  fix: `)
  }
  expect(await readdir(empty)).toEqual([])
})

test("--write on a copy of migrate-nuxt-in gives tests/fixtures/migrate-nuxt-out byte for byte", async () => {
  const dir = await copy()
  const { code, out, err } = await hamur("migrate", "nuxt", dir, "--write")
  expect(err).toEqual([])
  expect(code).toBe(0)
  expect(out).toEqual([
    "hamur migrate nuxt: 75 uses in 21 files: 20 same, 48 manual, 7 none",
    "Rewrote 19 files, moved 14; 8 uses are left to do (hamur-migration.md)",
  ])
  expect(await contents(dir)).toEqual(await contents(OUT))
})

test("--write --dry-run prints a unified diff and writes nothing", async () => {
  const dir = await copy()
  const before = await snapshot(dir)
  const { code, out } = await hamur("migrate", "nuxt", dir, "--write", "--dry-run")
  expect(code).toBe(0)
  expect(out).toEqual(
    expect.arrayContaining([
      "--- pages/index.vue",
      "+++ app/pages/index.vue",
      "--- server/api/movies.get.ts",
      "+++ server/api/movies.get.ts",
      '-import { getQuery } from "h3";',
      "--- /dev/null",
      "+++ server/index.ts",
      '+export { getApiMovies } from "./api/movies.get.ts";',
    ]),
  )
  expect(out.slice(-2)).toEqual([
    "would hamur migrate nuxt: 75 uses in 21 files: 20 same, 48 manual, 7 none",
    "would rewrite 19 files, move 14; 8 uses are left to do",
  ])
  expect(await snapshot(dir)).toEqual(before)
})

test("--write in a git work tree with uncommitted changes is refused, and --force writes", async () => {
  const dir = await copy()
  expect(Bun.spawnSync(["git", "init", "-q", dir]).exitCode).toBe(0)
  const before = await snapshot(dir)
  const refused = await hamur("migrate", "nuxt", dir, "--write")
  expect(refused.code).toBe(1)
  expect(refused.err[0]).toStartWith(
    `error: HAMUR_E0205 ${dir} has uncommitted changes; commit them first, or pass --force\n`,
  )
  expect(await snapshot(dir)).toEqual(before)
  expect((await hamur("migrate", "nuxt", dir, "--write", "--force")).code).toBe(0)
  expect(await readFile(join(dir, "server/index.ts"), "utf8")).toBe(
    await readFile(join(OUT, "server/index.ts"), "utf8"),
  )
})

test("--write accepts the report a first run wrote, and another changed file still stops it", async () => {
  const dir = await copy()
  expect(Bun.spawnSync(["git", "init", "-q", dir]).exitCode).toBe(0)
  const git = (...args: string[]) =>
    Bun.spawnSync(["git", "-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", ...args]).exitCode
  expect(git("add", "-A")).toBe(0)
  expect(git("commit", "-q", "-m", "app")).toBe(0)
  expect((await hamur("migrate", "nuxt", dir)).code).toBe(0)
  expect(await Bun.file(join(dir, "hamur-migration.md")).exists()).toBe(true)
  await writeFile(join(dir, "stray.txt"), "x\n")
  const refused = await hamur("migrate", "nuxt", dir, "--write")
  expect(refused.code).toBe(1)
  expect(refused.err[0]).toStartWith(
    `error: HAMUR_E0205 ${dir} has uncommitted changes; commit them first, or pass --force\n`,
  )
  await rm(join(dir, "stray.txt"))
  expect((await hamur("migrate", "nuxt", dir, "--write")).code).toBe(0)
})

test("--force without --write, and a move through a linked folder out of dir, fail and write nothing", async () => {
  const forced = await hamur("migrate", "nuxt", FIXTURE, "--force")
  expect(forced.code).toBe(2)
  expect(forced.err[0]).toStartWith("error: HAMUR_E0203 --force needs --write\n")
  const outside = await mkdtemp(join(tmpdir(), "hamur-migrate-outside-"))
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-linked-"))
  made.push(outside, dir)
  await writeFile(join(dir, "nuxt.config.ts"), "export default defineNuxtConfig({});\n")
  await mkdir(join(dir, "pages"))
  await writeFile(join(dir, "pages/index.vue"), "<template><p>Home</p></template>\n")
  await symlink(outside, join(dir, "app"), "dir")
  const before = await snapshot(dir)
  const { code, err } = await hamur("migrate", "nuxt", dir, "--write")
  expect(code).toBe(1)
  expect(err[0]).toStartWith(`error: HAMUR_E0204 Refusing to write app/pages/index.vue: it is outside ${dir}\n`)
  expect(await snapshot(dir)).toEqual(before)
  expect(await readdir(outside)).toEqual([])
})

test("the migrated copy builds with hamur build, and its pages, handlers, middleware and redirects answer", async () => {
  const app = await buildFixture("migrate-nuxt-in", {
    // What the report leaves to the user before a build: the adapter installed, the Hamur modules and pinia it names not added yet, and the use of an error in the middleware.
    framework: "vue",
    prepare: async (root) => {
      const { code, err } = await hamur("migrate", "nuxt", root, "--write")
      expect([code, err]).toEqual([0, []])
      const config = join(root, "hamur.config.ts")
      await writeFile(
        config,
        (await readFile(config, "utf8"))
          .replace('import image from "@hamur/image";\n', "")
          .replace("  use: [image()],\n", ""),
      )
      await rm(join(root, "app/stores"), { recursive: true })
      await rm(join(root, "app/pages/cart.vue"))
      const auth = join(root, "app/middleware/auth.ts")
      await writeFile(auth, (await readFile(auth, "utf8")).replace(/.*useError.*\n/, ""))
    },
  })
  try {
    const response = await app.fetch("/", { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("About (0 useRoute in a string is not a use)")
    expect(response.headers.get("x-powered-by")).toBe("movies")
    expect(await (await app.fetch("/api/local")).json()).toEqual([{ id: 1, title: "Alien" }])
    const moved = await app.fetch("/films/1?a=b", { redirect: "manual" })
    expect([moved.status, moved.headers.get("location")]).toEqual([301, "/movies/1?a=b"])
    const guarded = await app.fetch("/admin", { redirect: "manual" })
    expect([guarded.status, guarded.headers.get("location")]).toEqual([302, "/login"])
    const admin = await app.fetch("/admin", { headers: { accept: "text/html", cookie: "token=1" } })
    expect(admin.status).toBe(200)
    expect(await admin.text()).toContain("THE ADMIN")
  } finally {
    await app.close()
  }
}, 120_000)
