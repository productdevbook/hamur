import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readdir, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { publishedModules } from "../scripts/published.ts"
import { link } from "./utils/links.ts"

const EXAMPLES = join(import.meta.dir, "../examples")
const names = [
  "angular-basic",
  "html-basic",
  "preact-basic",
  "qwik-basic",
  "react-basic",
  "solid-basic",
  "svelte-basic",
  "todo",
  "vue-basic",
]
let parent: string

async function run(cwd: string, cmd: string[]) {
  const proc = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { output: stdout + stderr, code }
}

// A fresh clone: the example's sources without `.hamur`, with the installed packages linked in, Hamur's as published.
async function copyExample(name: string): Promise<string> {
  const source = join(EXAMPLES, name)
  const dir = join(parent, `${name}-${crypto.randomUUID().slice(0, 8)}`)
  await cp(source, dir, {
    recursive: true,
    filter: (path) => !/(^|[\\/])(node_modules|\.output|\.hamur|\.data)$/.test(path),
  })
  const modules = join(dir, "node_modules")
  await mkdir(modules)
  const published = await publishedModules()
  for (const entry of await readdir(join(source, "node_modules"))) {
    if (entry === "hamur") await link(join(published, "hamur"), join(modules, entry))
    else if (entry === "@hamur") {
      await mkdir(join(modules, entry))
      for (const name of await readdir(join(source, "node_modules", entry)))
        await link(join(published, entry, name), join(modules, entry, name))
    } else if (entry.startsWith("@")) {
      // Windows reads a relative link inside a junction from the junction's place, so a scope is a directory of links, not a link.
      await mkdir(join(modules, entry))
      for (const name of await readdir(join(source, "node_modules", entry)))
        await link(await realpath(join(source, "node_modules", entry, name)), join(modules, entry, name))
    } else await link(await realpath(join(source, "node_modules", entry)), join(modules, entry))
  }
  return dir
}

beforeAll(async () => {
  parent = await mkdtemp(join(tmpdir(), "hamur-examples-types-"))
})
afterAll(() => rm(parent, { recursive: true, force: true }))

describe("examples typecheck from a fresh clone", () => {
  for (const name of names) {
    test(
      name,
      async () => {
        const dir = await copyExample(name)
        const typecheck = await run(dir, [process.execPath, "run", "typecheck"])
        expect(typecheck.output).toContain("Wrote")
        expect(typecheck.code).toBe(0)
      },
      120_000,
    )
  }
})

describe("the type checkers read .svelte and .vue files", () => {
  for (const [name, file, attribute] of [
    ["svelte-basic", "app/pages/about.svelte", ""],
    ["vue-basic", "app/pages/about.vue", " setup"],
  ] as const) {
    test(`${name} fails on a wrong type in ${file}`, async () => {
      const dir = await copyExample(name)
      await Bun.write(join(dir, file), `<script${attribute} lang="ts">const n: number = "x";</script>\n`)
      const typecheck = await run(dir, [process.execPath, "run", "typecheck"])
      expect(typecheck.code).not.toBe(0)
      expect(typecheck.output).toContain(file.split("/").pop()!)
    }, 120_000)
  }
})
