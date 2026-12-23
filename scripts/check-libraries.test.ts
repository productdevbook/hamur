import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { ADAPTER_NAMES } from "../packages/hamur/src/adapter/load.ts"
import { checkLibraries, librariesIn, TEXTS } from "./check-libraries.ts"

const roots: string[] = []

function tree(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-libraries-"))
  roots.push(root)
  for (const [path, content] of Object.entries(files)) {
    const full = join(root, path)
    mkdirSync(dirname(full), { recursive: true })
    writeFileSync(full, content)
  }
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const only = (text: string) => checkLibraries(tree({ "a.md": text }), ["a.md"])

test("a text that names every published adapter, in any order, passes", () => {
  expect(only("for React, Vue, Preact, Svelte, Solid, Angular and plain HTML.")).toEqual([])
  expect(only("Angular, HTML, Solid, Svelte, Preact, Vue and React")).toEqual([])
  expect(only("in React, Vue, Preact, Svelte, Solid, Angular or plain HTML.")).toEqual([])
})

test("a text without Angular names what it lists and what is published", () => {
  expect(only("one\nfor React, Vue, Preact, Svelte, Solid and plain HTML: file routing")).toEqual([
    {
      file: "a.md",
      line: 2,
      detail:
        "names React, Vue, Preact, Svelte, Solid, plain HTML; the published adapters are React, Vue, Preact, Svelte, Solid, plain HTML, Angular",
    },
  ])
})

test("Qwik is not published, so a list that names it fails", () => {
  expect(only("React, Vue, Preact, Svelte, Solid, plain HTML, Angular and Qwik").length).toBe(1)
})

test("two libraries named beside each other are not the list", () => {
  expect(librariesIn("Components for React and Vue; Solid too.")).toEqual([])
})

test("a listed text that is missing fails", () => {
  expect(checkLibraries(tree({}), ["a.md"])).toEqual([{ file: "a.md", line: 1, detail: "does not exist" }])
})

test("the names are the ones the list of adapters carries", () => {
  expect(ADAPTER_NAMES.html).toBe("plain HTML")
  expect(TEXTS.length).toBeGreaterThan(0)
})
