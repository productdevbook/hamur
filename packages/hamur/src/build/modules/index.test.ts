import { expect, test } from "bun:test"
import { readdirSync } from "node:fs"
import { join } from "node:path"
import type { VirtualModuleSpec } from "../vfs.ts"
import { VIRTUAL_MODULES } from "./index.ts"

interface Entry {
  file: string
  spec: VirtualModuleSpec
}

function problems(entries: Entry[], listed: readonly VirtualModuleSpec[]): string[] {
  const found: string[] = []
  const owner = new Map<string, string>()
  for (const { file, spec } of entries) {
    const first = owner.get(spec.id)
    if (first !== undefined) found.push(`${file}: ${spec.id} is also the id of ${first}`)
    else owner.set(spec.id, file)
    if (!listed.includes(spec)) found.push(`${file}: ${spec.id} is not in VIRTUAL_MODULES`)
  }
  const files = new Map(entries.map(({ file, spec }) => [spec, file]))
  for (let index = 1; index < listed.length; index++) {
    const { id } = listed[index]!
    if (id < listed[index - 1]!.id)
      found.push(`${files.get(listed[index]!) ?? id}: ${id} is listed after ${listed[index - 1]!.id}`)
  }
  return found
}

const spec = (id: string): VirtualModuleSpec => ({ id, source: () => "" })

test("a file that repeats an id, a file missing from the array and an unsorted array are each named", () => {
  const a = spec("#hamur/a")
  const b = spec("#hamur/b")
  const c = spec("#hamur/c")
  const again = spec("#hamur/a")
  expect(
    problems(
      [
        { file: "a.ts", spec: a },
        { file: "again.ts", spec: again },
      ],
      [a, again],
    ),
  ).toEqual(["again.ts: #hamur/a is also the id of a.ts"])
  expect(
    problems(
      [
        { file: "a.ts", spec: a },
        { file: "b.ts", spec: b },
      ],
      [a],
    ),
  ).toEqual(["b.ts: #hamur/b is not in VIRTUAL_MODULES"])
  expect(
    problems(
      [
        { file: "b.ts", spec: b },
        { file: "c.ts", spec: c },
      ],
      [c, b],
    ),
  ).toEqual(["b.ts: #hamur/b is listed after #hamur/c"])
})

test("every file of build/modules is listed once, sorted by id, with an id of its own", async () => {
  const files = readdirSync(import.meta.dir).filter(
    (name) => name.endsWith(".ts") && name !== "index.ts" && !name.endsWith(".test.ts"),
  )
  const entries: Entry[] = []
  for (const file of files) {
    const { default: exported } = (await import(join(import.meta.dir, file))) as { default?: VirtualModuleSpec }
    if (!exported || typeof exported.id !== "string")
      throw new Error(`${file} does not export its VirtualModuleSpec as default`)
    entries.push({ file, spec: exported })
  }
  expect(entries.length).toBe(VIRTUAL_MODULES.length)
  expect(problems(entries, VIRTUAL_MODULES)).toEqual([])
})
