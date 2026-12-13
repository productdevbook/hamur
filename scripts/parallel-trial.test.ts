import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { FEATURES, git, mergeInOrder, report } from "./parallel-trial.ts"

let repo = ""
let base = ""

function commitOn(branch: string, files: Record<string, string>): void {
  git(repo, "checkout", "-q", "-b", branch, base)
  for (const [name, text] of Object.entries(files)) writeFileSync(join(repo, name), text)
  git(repo, "add", "--", ...Object.keys(files))
  git(repo, "commit", "-q", "-m", branch)
}

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), "parallel-trial-"))
  git(repo, "init", "-q", "-b", "main")
  writeFileSync(join(repo, "index.ts"), 'export * from "./a.ts"\n')
  git(repo, "add", "--", "index.ts")
  git(repo, "commit", "-q", "-m", "base")
  base = git(repo, "rev-parse", "HEAD").trim()
  commitOn("one", { "index.ts": 'export * from "./a.ts"\nexport * from "./b.ts"\n', "b.ts": "export const b = 1\n" })
  commitOn("two", { "index.ts": 'export * from "./a.ts"\nexport * from "./c.ts"\n', "c.ts": "export const c = 1\n" })
  commitOn("three", { "d.ts": "export const d = 1\n" })
  git(repo, "checkout", "-q", "-b", "merged", base)
})

afterAll(() => rmSync(repo, { recursive: true, force: true }))

test("merges in order, names the files each branch touched and the ones that conflicted, and goes on after a conflict", () => {
  const merged = mergeInOrder(repo, base, ["one", "two", "three"])
  expect(merged).toEqual([
    { branch: "one", files: ["b.ts", "index.ts"], conflicts: [] },
    { branch: "two", files: ["c.ts", "index.ts"], conflicts: ["index.ts"] },
    { branch: "three", files: ["d.ts"], conflicts: [] },
  ])
  expect(git(repo, "status", "--porcelain")).toBe("")
  expect(git(repo, "ls-files").split("\n").filter(Boolean).sort()).toEqual(["b.ts", "d.ts", "index.ts"])

  expect(report(merged, 125_000)).toBe(
    [
      "| Branch | Files | Files touched | Merge |",
      "| ------ | ----- | ------------- | ----- |",
      "| one | 2 | `b.ts`, `index.ts` | clean |",
      "| two | 2 | `c.ts`, `index.ts` | `index.ts` |",
      "| three | 1 | `d.ts` | clean |",
      "",
      "1 of 3 merges conflicted; wall time 2 min 5 s.",
    ].join("\n"),
  )
})

test("ten features, five on the example app and five on the framework, each with its own id and area", () => {
  expect(FEATURES).toHaveLength(10)
  expect(FEATURES.filter((feature) => feature.prompt.startsWith("In examples/"))).toHaveLength(5)
  expect(FEATURES.filter((feature) => feature.prompt.startsWith("In packages/hamur"))).toHaveLength(5)
  expect(new Set(FEATURES.map((feature) => feature.id)).size).toBe(10)
  expect(new Set(FEATURES.map((feature) => feature.area)).size).toBe(10)
})
