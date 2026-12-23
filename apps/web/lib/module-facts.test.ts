import { expect, test } from "bun:test"
import { join } from "node:path"
import { FIRST_PARTY_MODULES } from "../../../packages/hamur/src/cli/modules.ts"
import { docsEntries } from "../build/docs-loader.ts"
import { MODULE_FACTS } from "./module-facts.ts"

const repo = join(import.meta.dir, "../../..")
const all = Object.entries(MODULE_FACTS)

test("every first-party module has its facts, and no other name has", () => {
  expect(Object.keys(MODULE_FACTS).sort()).toEqual(FIRST_PARTY_MODULES.map(({ name }) => name).sort())
})

test("the page of each module exists, and a module it names is one", async () => {
  const pages = new Set((await docsEntries(join(import.meta.dir, ".."))).map(({ path }) => path))
  for (const [name, { page, needs, also }] of all) {
    expect(pages.has(page), `${name}: ${page}`).toBe(true)
    for (const other of Object.keys({ ...needs, ...also }))
      expect(MODULE_FACTS[other], `${name}: ${other}`).toBeDefined()
  }
})

test("every camelCase name is written in the module's source, or in Hamur's", async () => {
  const sources = new Map<string, string>()
  const sourceOf = async (dir: string): Promise<string> => {
    if (!sources.has(dir)) {
      const files = await Array.fromAsync(
        new Bun.Glob("src/**/*.{ts,tsx,vue,svelte}").scan(join(repo, "packages", dir)),
      )
      const texts = await Promise.all(files.map((file) => Bun.file(join(repo, "packages", dir, file)).text()))
      sources.set(dir, texts.join("\n"))
    }
    return sources.get(dir)!
  }
  const unknown: string[] = []
  for (const [module, { parts }] of all)
    for (const { name } of parts)
      for (const [word] of name.matchAll(/\b(?:[a-z]+[A-Z]|[A-Z][a-z]+[A-Z])\w*/g)) {
        const written = new RegExp(`\\b${word}\\b`)
        if (!written.test(await sourceOf(module)) && !written.test(await sourceOf("hamur")))
          unknown.push(`${module}: ${word}`)
      }
  expect(unknown).toEqual([])
})

test("every @hamur entry that a line of code imports is an export of its package", async () => {
  const missing: string[] = []
  for (const [module, { parts, choice }] of all)
    for (const { code = "" } of [...parts, ...(choice?.rows ?? [])])
      for (const [, name, entry = ""] of code.matchAll(/from "@hamur\/([\w-]+)((?:\/[\w-]+)*)"/g)) {
        const { exports } = (await Bun.file(join(repo, "packages", name!, "package.json")).json()) as {
          exports: Record<string, unknown>
        }
        if (!(`.${entry}` in exports)) missing.push(`${module}: @hamur/${name}${entry}`)
      }
  expect(missing).toEqual([])
})
