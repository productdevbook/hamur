import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { changelog, parseCommit, prependSection, previousTag } from "./changelog.ts"

let repo = ""
const hashes: string[] = []

function git(...args: string[]): string {
  const env = {
    ...process.env,
    GIT_AUTHOR_NAME: "t",
    GIT_AUTHOR_EMAIL: "t@t",
    GIT_COMMITTER_NAME: "t",
    GIT_COMMITTER_EMAIL: "t@t",
  }
  const proc = Bun.spawnSync(["git", ...args], { cwd: repo, env, stdout: "pipe", stderr: "pipe" })
  if (proc.exitCode !== 0) throw new Error(proc.stderr.toString())
  return proc.stdout.toString().trim()
}

function commit(message: string): void {
  writeFileSync(join(repo, "file.txt"), `${hashes.length}\n`)
  git("add", "file.txt")
  git("commit", "-m", message)
  hashes.push(git("rev-parse", "HEAD"))
}

beforeAll(() => {
  repo = mkdtempSync(join(tmpdir(), "hamur-changelog-"))
  git("init", "-q", "-b", "main")
  commit("chore: before the first tag")
  git("tag", "v0.1.0")
  commit("feat(router): add typed params, closes #12\n\nRefs #12")
  commit("fix: stop leaking the cookie\n\nRefs #30, #31")
  commit("perf(build): cache the graph")
  commit("refactor!: rename the loader export\n\nBREAKING CHANGE: `load` is now `loader`.")
  commit("docs: explain the cache\n\nRefs #7")
  commit("test: not listed")
  commit("not a conventional message")
  commit("feat(server)!: drop the legacy handler")
})

afterAll(() => {
  if (repo) rmSync(repo, { recursive: true, force: true })
})

const short = (n: number) => hashes[n]!.slice(0, 7)
const link = (n: number) => `([${short(n)}](https://github.com/productdevbook/hamur/commit/${hashes[n]}))`
const issue = (n: number) => `[#${n}](https://github.com/productdevbook/hamur/issues/${n})`

test("groups commits, links issues and puts breaking changes first, byte for byte", async () => {
  const { section, notes } = await changelog({
    root: repo,
    from: "v0.1.0",
    to: "HEAD",
    version: "0.2.0",
    date: "2026-10-28",
  })
  const expected = `### Breaking changes

- **server:** drop the legacy handler ${link(8)}
- \`load\` is now \`loader\`. ${link(4)}

### Features

- **server:** drop the legacy handler ${link(8)}
- **router:** add typed params, closes ${issue(12)} ${link(1)}

### Bug fixes

- stop leaking the cookie (${issue(30)}, ${issue(31)}) ${link(2)}

### Performance

- **build:** cache the graph ${link(3)}

### Refactoring

- rename the loader export ${link(4)}

### Documentation

- explain the cache (${issue(7)}) ${link(5)}
`
  expect(notes).toBe(expected)
  expect(section).toBe(`## 0.2.0 (2026-10-28)\n\n${expected}`)
})

test("a range without notable commits says so", async () => {
  const { notes } = await changelog({ root: repo, from: "HEAD~3", to: "HEAD~2", version: "0.2.0", date: "2026-10-28" })
  expect(notes).toBe("No notable changes.\n")
})

test("the previous tag skips the tag being released", async () => {
  git("tag", "v0.2.0")
  expect(await previousTag(repo, "v0.2.0")).toBe("v0.1.0")
  expect(await previousTag(repo, "v0.3.0")).toBe("v0.2.0")
})

test("prependSection keeps the title once and puts the newest section first", () => {
  const dir = mkdtempSync(join(tmpdir(), "hamur-changelog-file-"))
  try {
    prependSection(dir, "## 0.1.0 (a)\n\nOne.\n")
    prependSection(dir, "## 0.2.0 (b)\n\nTwo.\n")
    expect(readFileSync(join(dir, "CHANGELOG.md"), "utf8")).toBe(
      "# Changelog\n\n## 0.2.0 (b)\n\nTwo.\n\n## 0.1.0 (a)\n\nOne.\n",
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("parseCommit ignores subjects that are not Conventional Commits", () => {
  expect(parseCommit("a", "Merge branch main", "")).toBeUndefined()
  expect(parseCommit("a", "fix(x): y", "BREAKING-CHANGE: z")?.breaking).toEqual(["z"])
})
