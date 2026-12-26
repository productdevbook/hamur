import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { reexec } from "./production.ts"

let dir: string
let app: string
let script: string

beforeAll(async () => {
  dir = await realpath(await mkdtemp(join(tmpdir(), "hamur-reexec-")))
  app = join(dir, "app")
  script = join(dir, "child.ts")
  await mkdir(app)
  await Bun.write(
    script,
    `await Bun.write(${JSON.stringify(join(dir, "seen.json"))}, JSON.stringify({ argv: process.argv.slice(2), cwd: process.cwd(), env: process.env.NODE_ENV }))\n`,
  )
})

afterAll(() => rm(dir, { recursive: true, force: true }))

const child = async (argv: string[]) => {
  await rm(join(dir, "seen.json"), { force: true })
  expect(await reexec(argv, script)).toBe(0)
  return (await Bun.file(join(dir, "seen.json")).json()) as { argv: string[]; cwd: string; env: string }
}

test("the value of an option is not taken for the app's folder", async () => {
  for (const argv of [
    ["build", "--routes", "/"],
    ["build", "--routes", "/blog/**"],
    ["build", "--analyze", "html"],
    ["build", "--format", "json"],
    ["typegen", "--openapi", "a=b.json@http://localhost"],
  ]) {
    const seen = await child([...argv, app])
    expect(seen.argv).toEqual([...argv, "."])
    expect(seen.cwd).toBe(app)
  }
  const here = await child(["build", "--routes", "/"])
  expect(here).toEqual({ argv: ["build", "--routes", "/"], cwd: process.cwd(), env: "production" })
})

test("the files of --insights and --from are named from where the command was typed", async () => {
  expect((await child(["build", "--insights", "reports.json", app])).argv).toEqual([
    "build",
    "--insights",
    resolve("reports.json"),
    ".",
  ])
  expect((await child(["build", "--insights=reports.json", app])).argv[1]).toBe(`--insights=${resolve("reports.json")}`)
  expect((await child(["preview", "--from", "out.tar.gz", app])).argv).toEqual([
    "preview",
    "--from",
    resolve("out.tar.gz"),
    ".",
  ])
})
