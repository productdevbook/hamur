import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  type Commit,
  changelog,
  fetchLogins,
  packageOf,
  parseCommit,
  prependSection,
  previousTag,
  renderNotes,
} from "./changelog.ts"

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
    token: "",
  })
  const expected = `### 🚨 Breaking Changes

- **server:** Drop the legacy handler ${link(8)}
- \`load\` is now \`loader\`. ${link(4)}

### 🚀 Features

- **server:** Drop the legacy handler ${link(8)}
- **router:** Add typed params, closes ${issue(12)} ${link(1)}

### 🐞 Bug Fixes

- Stop leaking the cookie (${issue(30)}, ${issue(31)}) ${link(2)}

### 🏎 Performance

- **build:** Cache the graph ${link(3)}

### 💅 Refactors

- Rename the loader export ${link(4)}

### 📖 Documentation

- Explain the cache (${issue(7)}) ${link(5)}
`
  expect(notes).toBe(expected)
  expect(section).toBe(`## 0.2.0 (2026-10-28)\n\n${expected}`)
})

test("a range without notable commits says so", async () => {
  const { notes } = await changelog({
    root: repo,
    from: "HEAD~3",
    to: "HEAD~2",
    version: "0.2.0",
    date: "2026-10-28",
    token: "",
  })
  expect(notes).toBe(
    "No notable changes.\n\n##### [View changes on GitHub](https://github.com/productdevbook/hamur/compare/HEAD~3...HEAD~2)\n",
  )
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

test("a breaking change footer runs over its lines up to a blank line or the next footer", () => {
  const breaking = (body: string) => parseCommit("a", "feat!: y", body)?.breaking
  expect(breaking("BREAKING CHANGE: `a` and\n`b` are gone.\n\nRefs #1")).toEqual(["`a` and `b` are gone."])
  expect(breaking("BREAKING CHANGE: one\ntwo\nCo-authored-by: A <a@b.c>")).toEqual(["one two"])
  expect(breaking("BREAKING CHANGE: one\ntwo\nRefs #1")).toEqual(["one two"])
  expect(breaking("BREAKING CHANGE: one\nBREAKING CHANGE: two")).toEqual(["one", "two"])
})

const REPO = "https://github.com/productdevbook/hamur"
const packages = { hamur: "hamur", mail: "@hamur/mail", db: "@hamur/db" }
const make = (hash: string, subject: string, changed: Record<string, number> = {}, body = ""): Commit => {
  const commit = parseCommit(hash, subject, body, changed)
  if (!commit) throw new Error(subject)
  return commit
}
const at = (hash: string) => `([${hash.slice(0, 7)}](${REPO}/commit/${hash}))`

test("a breaking change that the squash messages of stacked pull requests repeat is listed once, at its oldest commit", () => {
  const bun = "BREAKING CHANGE: hamur refuses to start on Bun 1.4.5 and older. Run `bun upgrade`."
  const markdown = "BREAKING CHANGE: `MarkdownRenderer` is no longer\nexported from `@hamur/adapter-react`."
  const first = make("a".repeat(40), "build!: require Bun 1.5.0 (#1)", { hamur: 1 }, bun)
  const second = make("b".repeat(40), "feat!: load the components (#2)", { hamur: 1 }, `${bun}\n\n${markdown}`)
  const third = make(
    "c".repeat(40),
    "feat!: find a component by name (#3)",
    { hamur: 1 },
    `${bun}\n\n${markdown}\n\n${markdown}\n\nBREAKING CHANGE: a list is gone.`,
  )
  const notes = renderNotes([third, second, first], { packages })
  const breaking = notes.slice(0, notes.indexOf("### 🚀"))
  const from = (n: number, hash: string) => `- in [#${n}](${REPO}/pull/${n}) ${at(hash.repeat(40))}`
  expect(breaking.split("\n").filter((line) => line.startsWith("  - "))).toEqual([
    `  - A list is gone. ${from(3, "c")}`,
    `  - \`MarkdownRenderer\` is no longer exported from \`@hamur/adapter-react\`. ${from(2, "b")}`,
    `  - Hamur refuses to start on Bun 1.4.5 and older. Run \`bun upgrade\`. ${from(1, "a")}`,
  ])
})

test("the changed declarations of a package follow its breaking changes, also when no commit is marked", () => {
  const declarations = new Map([
    ["@hamur/mail", ["Declarations of `@hamur/mail`: removed `send`"]],
    ["hamur", ["Declarations of `hamur/app`: changed `useTools` (experimental)"]],
  ])
  const marked = make("a".repeat(40), "feat(mail)!: one name", { mail: 1 })
  const notes = renderNotes([marked], { packages, declarations })
  expect(notes.slice(0, notes.indexOf("### 🚀"))).toBe(`### 🚨 Breaking Changes

- **hamur**: Declarations of \`hamur/app\`: changed \`useTools\` (experimental)
- **@hamur/mail**:
  - One name ${at("a".repeat(40))}
  - Declarations of \`@hamur/mail\`: removed \`send\`

`)
  const unmarked = renderNotes([make("b".repeat(40), "fix: x", { hamur: 1 })], { packages, declarations })
  expect(unmarked).toStartWith("### 🚨 Breaking Changes\n\n- **hamur**: Declarations of")
})

test("a squash merge suffix becomes the pull request link and leaves the text", () => {
  const commit = make("a".repeat(40), "feat: send a mail from a queue (#12)", {}, "Refs #12\nRefs #13")
  expect(commit.description).toBe("send a mail from a queue")
  expect(commit.pr).toBe(12)
  expect(commit.issues).toEqual([13])
})

test("the scope names the package, by short or full npm name", () => {
  expect(packageOf(make("a", "feat(mail): x", { db: 90 }), packages)).toBe("@hamur/mail")
  expect(packageOf(make("a", "feat(@hamur/db): x", { mail: 90 }), packages)).toBe("@hamur/db")
  expect(packageOf(make("a", "feat(router): x", { mail: 5, db: 40 }), packages)).toBe("@hamur/db")
  expect(packageOf(make("a", "feat(router): x", { scripts: 9 }), packages)).toBeUndefined()
  expect(packageOf(make("a", "feat: x"), packages)).toBeUndefined()
})

test("entries group by package, hamur first, a lone entry on one line", () => {
  const h = (c: string) => c.repeat(40)
  const notes = renderNotes(
    [
      make(h("1"), "feat: queue a mail (#12)", { mail: 30 }),
      make(h("2"), "feat: add a loader (#13)", { hamur: 4 }),
      make(h("3"), "feat: second mail feature", { mail: 8 }),
      make(h("4"), "feat: no package at all", { scripts: 8 }),
      make(h("5"), "fix(db): close the pool (#14)", { mail: 2, db: 1 }),
    ],
    { packages, logins: new Map([[h("1"), "octocat"]]) },
  )
  expect(notes).toBe(`### 🚀 Features

- No package at all ${at(h("4"))}
- **hamur**: Add a loader - in [#13](${REPO}/pull/13) ${at(h("2"))}
- **@hamur/mail**:
  - Queue a mail - by [@octocat](https://github.com/octocat) in [#12](${REPO}/pull/12) ${at(h("1"))}
  - Second mail feature ${at(h("3"))}

### 🐞 Bug Fixes

- **@hamur/db**: Close the pool - in [#14](${REPO}/pull/14) ${at(h("5"))}
`)
})

test("test files do not decide the group", async () => {
  const dir = mkdtempSync(join(tmpdir(), "hamur-changelog-pkgs-"))
  try {
    for (const name of ["a", "b"]) {
      mkdirSync(join(dir, "packages", name), { recursive: true })
      writeFileSync(join(dir, "packages", name, "package.json"), JSON.stringify({ name: `@hamur/${name}` }))
    }
    const run = (...args: string[]) => {
      const proc = Bun.spawnSync(["git", ...args], {
        cwd: dir,
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: "t",
          GIT_AUTHOR_EMAIL: "t@t",
          GIT_COMMITTER_NAME: "t",
          GIT_COMMITTER_EMAIL: "t@t",
        },
      })
      if (proc.exitCode !== 0) throw new Error(proc.stderr.toString())
    }
    run("init", "-q", "-b", "main")
    writeFileSync(join(dir, "packages/a/index.ts"), "1\n")
    writeFileSync(join(dir, "packages/b/index.ts"), "1\n2\n3\n")
    writeFileSync(join(dir, "packages/a/index.test.ts"), "1\n2\n3\n4\n5\n6\n7\n8\n")
    run("add", ".")
    run("commit", "-m", "feat: both (#5)")
    const { notes } = await changelog({ root: dir, to: "HEAD", version: "1.0.0", date: "x", token: "" })
    expect(notes).toContain("- **@hamur/b**: Both - in [#5]")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test("the compare link closes the notes only when a range is given", () => {
  const commits = [make("a".repeat(40), "fix: x")]
  expect(renderNotes(commits, {})).not.toContain("View changes")
  expect(renderNotes(commits, { compare: { from: "v0.0.1", to: "v0.0.2" } })).toEndWith(
    `\n\n##### [View changes on GitHub](${REPO}/compare/v0.0.1...v0.0.2)\n`,
  )
})

test("fetchLogins skips without a token, and drops failed and unlinked commits", async () => {
  const request = (async (url: string | URL | Request) => {
    const hash = String(url).split("/").pop()
    if (hash === "ok") return Response.json({ author: { login: "octocat" } })
    if (hash === "none") return Response.json({ author: null })
    if (hash === "bad") return new Response("no", { status: 500 })
    throw new Error("network down")
  }) as typeof fetch
  expect((await fetchLogins(["ok"], "o/r", undefined, request)).size).toBe(0)
  const logins = await fetchLogins(["ok", "none", "bad", "boom"], "o/r", "t", request)
  expect([...logins]).toEqual([["ok", "octocat"]])
})

test("the notes of a tag name no packages: every package is at the version of the heading", async () => {
  const dir = mkdtempSync(join(tmpdir(), "hamur-changelog-tags-"))
  const run = (...args: string[]) => {
    const proc = Bun.spawnSync(["git", ...args], {
      cwd: dir,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "t",
        GIT_AUTHOR_EMAIL: "t@t",
        GIT_COMMITTER_NAME: "t",
        GIT_COMMITTER_EMAIL: "t@t",
      },
    })
    if (proc.exitCode !== 0) throw new Error(proc.stderr.toString())
    return proc.stdout.toString().trim()
  }
  const names = ["hamur", "@hamur/icon", "@hamur/alpine", "@hamur/fonts"]
  const release = (version: string) => {
    for (const name of names) {
      const folder = join(dir, "packages", name === "hamur" ? "hamur" : name.slice("@hamur/".length))
      mkdirSync(folder, { recursive: true })
      writeFileSync(join(folder, "package.json"), JSON.stringify({ name, version }))
    }
    run("add", ".")
    run("commit", "-m", `chore: release v${version}`)
    run("tag", `v${version}`)
  }
  try {
    run("init", "-q", "-b", "main")
    release("0.0.1")
    writeFileSync(join(dir, "packages/icon/index.ts"), "export const x = 1\n")
    run("add", ".")
    run("commit", "-m", "feat(icon): add x")
    const feat = run("rev-parse", "HEAD")
    release("0.0.2")

    const later = await changelog({ root: dir, from: "v0.0.1", to: "v0.0.2", version: "0.0.2", date: "x", token: "" })
    expect(later.section).toBe(`## 0.0.2 (x)

### 🚀 Features

- **@hamur/icon**: Add x ([${feat.slice(0, 7)}](${REPO}/commit/${feat}))

##### [View changes on GitHub](${REPO}/compare/v0.0.1...v0.0.2)
`)
    const first = await changelog({ root: dir, to: "v0.0.1", version: "0.0.1", date: "x", token: "" })
    expect(first.notes).toBe("No notable changes.\n")
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
