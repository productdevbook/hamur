import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, dirname, join, relative, sep } from "node:path"
import { listFiles, type FileRules, type Listing } from "./list-files.ts"

let root = ""
beforeEach(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "hamur-list-")))
})
afterEach(() => rm(root, { recursive: true, force: true }))

async function files(...names: string[]): Promise<void> {
  for (const name of names) {
    await mkdir(dirname(join(root, name)), { recursive: true })
    await writeFile(join(root, name), "x")
  }
}

const rules: FileRules = { enters: (dir) => basename(dir) !== "node_modules", counts: (file) => !file.endsWith(".txt") }

async function list(dir = root) {
  const listing: Listing = { files: new Set(), links: new Map() }
  await listFiles(dir, rules, listing)
  const shown = (file: string) => relative(root, file).split(sep).join("/")
  return {
    files: [...listing.files].map(shown).sort(),
    links: Object.fromEntries([...listing.links].map(([link, to]) => [shown(link), to])),
    unread: listing.unread,
  }
}

test("a refused folder is not entered, and a directory that is not there is empty", async () => {
  await files("a.md", "b.txt", "guide/c.md", "node_modules/kit/d.md")
  expect(await list()).toEqual({ files: ["a.md", "guide/c.md"], links: {}, unread: undefined })
  expect(await list(join(root, "missing"))).toEqual({ files: [], links: {}, unread: undefined })
  expect(await list(join(root, "a.md/below"))).toEqual({ files: [], links: {}, unread: undefined })
})

test("links that lead back end, and a folder is read once, under its own path when it has one in the tree", async () => {
  await files("one/a.md", "two/b.md")
  await symlink("../two", join(root, "one/two"))
  await symlink("../one", join(root, "two/one"))
  await symlink("..", join(root, "two/up"))
  await symlink("self", join(root, "self"))
  await symlink("nowhere", join(root, "broken"))
  expect(await list()).toEqual({
    files: ["broken", "one/a.md", "one/two", "self", "two/b.md", "two/one", "two/up"],
    links: { "one/two": "../two", "two/one": "../one", "two/up": ".." },
    unread: undefined,
  })
})

test("a linked folder outside the directory is read below its link", async () => {
  await files("docs/a.md", "shared/b.md")
  await symlink("../shared", join(root, "docs/shared"))
  expect((await list(join(root, "docs"))).files).toEqual(["docs/a.md", "docs/shared", "docs/shared/b.md"])
})
