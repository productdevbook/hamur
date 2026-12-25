import { afterEach, describe, expect, mock, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { chmod, mkdtemp, mkdir, rename, rm, unlink, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join, relative, sep } from "node:path"
import { createIgnore } from "../scan/ignore.ts"
import { parseRules } from "../shared/glob.ts"
import { validateConfig } from "../config/validate.ts"
import { namedDirs, type WatchDir } from "./named-dirs.ts"
import {
  batchScans,
  changedBetween,
  FileSet,
  isIgnored,
  snapshotFiles,
  watchFiles,
  wslPollNotice,
  type Watcher,
} from "./watch.ts"

describe("batchScans", () => {
  test("with the watcher late, requests after each save wait for a fresh scan", async () => {
    let version = 1
    let observed = 0
    const scans: PromiseWithResolvers<void>[] = []
    const check = batchScans(async () => {
      const current = version
      const gate = Promise.withResolvers<void>()
      scans.push(gate)
      await gate.promise
      observed = current
    })
    const request = async () => {
      await check()
      return observed
    }

    const first = request()
    expect(scans).toHaveLength(1)
    version++
    const burst = Array.from({ length: 8 }, request)
    expect(scans).toHaveLength(1)
    scans[0]!.resolve()
    expect(await first).toBe(1)
    expect(scans).toHaveLength(2)
    version++
    const last = request()
    expect(scans).toHaveLength(2)
    scans[1]!.resolve()
    expect(await Promise.all(burst)).toEqual(Array(8).fill(2))
    expect(scans).toHaveLength(3)
    scans[2]!.resolve()
    expect(await last).toBe(3)
    expect(scans).toHaveLength(3)
  })

  test("a failed scan releases its own callers and the queue recovers", async () => {
    const gate = Promise.withResolvers<void>()
    let scans = 0
    const check = batchScans(async () => {
      if (++scans === 1) await gate.promise
      if (scans === 2) throw new Error("scan failed")
    })
    const first = check()
    const waiting = Promise.allSettled([check(), check()])
    gate.resolve()
    await first
    expect((await waiting).map((result) => result.status)).toEqual(["rejected", "rejected"])
    await check()
    expect(scans).toBe(3)
  })
})

describe("isIgnored", () => {
  test.each([
    ".git/config",
    ".data/kv/a.data",
    "app/.data/kv/a/b.data",
    "node_modules/x/index.js",
    "app/pages/.index.tsx.swp",
    "app/pages/sedAb12Cd",
    "app/pages/a.tsx~",
    "app/pages/a.swp",
    "app/pages/a.swx",
    "app/pages/a.tmp",
    "app/pages/.hidden",
    ".env.swp",
    ".eslintrc",
  ])("ignores %s", (path) => expect(isIgnored(path)).toBe(true))

  test.each([
    "app/pages/index.tsx",
    "app/pages/sed.tsx",
    "app/pages/sedAb12.tsx",
    "app/pages/sedAb12CdE",
    ".env",
    ".env.local",
    ".env.development",
  ])("keeps %s", (path) => expect(isIgnored(path)).toBe(false))
})

async function until(done: () => boolean, ms = 10_000): Promise<void> {
  const end = Date.now() + ms
  while (!done() && Date.now() < end) await Bun.sleep(20)
}

function inotifyWatches(): number {
  let count = 0
  for (const fd of readdirSync("/proc/self/fdinfo")) {
    try {
      count += readFileSync(`/proc/self/fdinfo/${fd}`, "utf8")
        .split("\n")
        .filter((line) => line.startsWith("inotify wd:")).length
    } catch {}
  }
  return count
}

describe("watchFiles", () => {
  let dir = ""
  let watcher: Watcher | undefined

  afterEach(async () => {
    watcher?.close()
    watcher = undefined
    await rm(dir, { recursive: true, force: true })
  })

  test("editor and tool temp files trigger no change, a page does", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-watch-"))
    await mkdir(join(dir, "app/pages"), { recursive: true })
    const batches: string[][] = []
    watcher = watchFiles([dir], (files) => batches.push(files))
    expect(await watcher.armed(5_000)).toBe(true)
    expect(existsSync(join(dir, ".hamur-probe")) || existsSync(join(dir, "app/.hamur-probe"))).toBe(false)
    // macOS FSEvents can report the directories created above, seconds late.
    const preexisting = new Set([join(dir, "app"), join(dir, "app/pages")])
    const reported = () => batches.flat().filter((file) => !preexisting.has(file))
    for (const name of ["sedAb12Cd", "index.tsx~", ".index.tsx.swp", "a.swx", "a.tmp", ".hidden"])
      await writeFile(join(dir, "app/pages", name), "x")
    const page = join(dir, "app/pages/about.tsx")
    await writeFile(page, "x")
    // Events arrive in order, so once the page is reported every temp file write before it has been delivered too.
    await until(() => reported().includes(page))
    await Bun.sleep(100)
    expect(reported()).toEqual([page])
  })

  test("an edit under an ignored path calls no rescan, a page edit calls it once", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-watch-"))
    await mkdir(join(dir, "app/pages"), { recursive: true })
    const ignore = createIgnore("_", [{ root: dir, rules: parseRules(["**/*.draft.*", "app/pages/wip"], "glob") }])
    const rescan = mock((_files: string[]) => {})
    watcher = watchFiles(
      [dir],
      (files) => rescan(files),
      undefined,
      (file) => ignore.ignored(file),
    )
    expect(await watcher.armed(5_000)).toBe(true)
    await mkdir(join(dir, "app/pages/wip"))
    await writeFile(join(dir, "app/pages/about.draft.ts"), "x")
    await writeFile(join(dir, "app/pages/about.draft.error.ts"), "x")
    await writeFile(join(dir, "app/pages/wip/a.ts"), "x")
    const page = join(dir, "app/pages/about.ts")
    await writeFile(page, "x")
    await until(() => rescan.mock.calls.some(([files]) => files.includes(page)))
    await Bun.sleep(150)
    const reported = rescan.mock.calls
      .flatMap(([files]) => files)
      .filter((file) => file !== join(dir, "app") && file !== join(dir, "app/pages"))
    expect(reported).toEqual([page])
  }, 30_000)

  test("stale probe files in the watched directories are removed before the watches open", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-watch-"))
    await mkdir(join(dir, "app/pages"), { recursive: true })
    const stale = [join(dir, ".hamur-probe"), join(dir, "app", `.hamur-probe-${crypto.randomUUID()}`)]
    const old = new Date(Date.now() - 120_000)
    for (const file of stale) {
      await writeFile(file, "")
      await utimes(file, old, old)
    }
    const fresh = join(dir, `.hamur-probe-${crypto.randomUUID()}`)
    await writeFile(fresh, "")
    watcher = watchFiles([dir], () => {})
    expect(stale.filter((file) => existsSync(file))).toEqual([])
    expect(existsSync(fresh)).toBe(true)
  })

  test("arming removes only the probes this watcher created in each directory", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-watch-"))
    await mkdir(join(dir, "app/pages"), { recursive: true })
    const stale = [join(dir, ".hamur-probe"), join(dir, "app/.hamur-probe")]
    for (const file of stale) {
      await writeFile(file, "keep")
      await utimes(file, new Date(0), new Date(0))
    }
    watcher = watchFiles([dir], () => {})
    expect(await watcher.armed(5_000)).toBe(true)
    for (const file of stale) expect(readFileSync(file, "utf8")).toBe("keep")
    for (const folder of [dir, join(dir, "app")])
      expect(readdirSync(folder).filter((name) => name.startsWith(".hamur-probe-"))).toEqual([])
  })

  test("node_modules, .git and .output get no watch; a top-level directory created later does", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-watch-"))
    await mkdir(join(dir, "app/pages"), { recursive: true })
    await mkdir(join(dir, ".git/objects"), { recursive: true })
    await mkdir(join(dir, ".output/server"), { recursive: true })
    await Promise.all(
      Array.from({ length: 1500 }, (_, index) =>
        mkdir(join(dir, `node_modules/pkg${index}/lib/dist`), { recursive: true }),
      ),
    )
    const linux = process.platform === "linux"
    const before = linux ? inotifyWatches() : 0
    const batches: string[][] = []
    watcher = watchFiles([dir], (files) => batches.push(files))
    expect(watcher.watched().sort((a, b) => a.dir.localeCompare(b.dir))).toEqual([
      { dir, recursive: false },
      { dir: join(dir, "app"), recursive: true },
    ])
    if (linux) expect(inotifyWatches() - before).toBeLessThan(100)

    expect(await watcher.armed(5_000)).toBe(true)
    await mkdir(join(dir, "server"))
    await until(() => watcher!.watched().some((entry) => entry.dir === join(dir, "server")))
    expect(await watcher.armed(5_000)).toBe(true)
    const route = join(dir, "server/hello.ts")
    await writeFile(route, "x")
    await until(() => batches.flat().includes(route))
    expect(batches.flat()).toContain(route)
    expect(watcher.watched()).toContainEqual({ dir: join(dir, "server"), recursive: true })
  }, 30_000)

  test("a new top-level directory loses no add, edit or delete made elsewhere while its watch opens", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-watch-"))
    const pages = join(dir, "app/pages")
    await mkdir(pages, { recursive: true })
    const rounds = Array.from({ length: 60 }, (_, index) => index)
    const path = (kind: string, index: number) => join(pages, `${kind}${index}.ts`)
    for (const index of rounds) {
      await writeFile(path("edited", index), "a")
      await writeFile(path("removed", index), "a")
    }
    const reported = new Set<string>()
    watcher = watchFiles([dir], (files) => files.forEach((file) => reported.add(file)))
    expect(await watcher.armed(5_000)).toBe(true)
    // macOS reports the files written before the watch opened, seconds late; those must not count.
    await Bun.sleep(1_000)
    reported.clear()
    await mkdir(join(dir, "public/fonts"), { recursive: true })
    await writeFile(join(dir, "public/fonts/a.woff2"), "x")
    for (const index of rounds) {
      await writeFile(path("added", index), "x")
      await writeFile(path("edited", index), "bb")
      await unlink(path("removed", index))
      await Bun.sleep(5)
    }
    const expected = rounds.flatMap((index) => ["added", "edited", "removed"].map((kind) => path(kind, index)))
    const missing = () => expected.filter((file) => !reported.has(file))
    await until(() => missing().length === 0)
    expect(missing()).toEqual([])
    expect(existsSync(join(dir, ".hamur-probe"))).toBe(false)
  }, 30_000)

  test("a folder that becomes a file is reported, and so is an edit after it", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-watch-"))
    const folder = join(dir, "app/pages")
    const other = join(dir, "app/other.ts")
    await mkdir(folder, { recursive: true })
    await writeFile(join(folder, "index.ts"), "a")
    await writeFile(other, "a")
    const reported = new Set<string>()
    watcher = watchFiles([dir], (files) => files.forEach((file) => reported.add(file)))
    expect(await watcher.armed(5_000)).toBe(true)
    await rm(folder, { recursive: true })
    await writeFile(folder, "x")
    await until(() => reported.has(folder))
    expect(reported).toContain(folder)
    reported.clear()
    await writeFile(other, "bb")
    await until(() => reported.has(other))
    expect(reported).toContain(other)
  }, 30_000)
})

for (const poll of [undefined, 100])
  describe(`named directories (poll: ${poll ?? false})`, () => {
    let dir = ""
    let watcher: Watcher | undefined
    let reported = new Set<string>()
    const unread: string[] = []

    afterEach(async () => {
      watcher?.close()
      watcher = undefined
      await rm(dir, { recursive: true, force: true })
    })

    async function start(files: string[], own: string[], named: WatchDir[], generated: string[] = []): Promise<void> {
      for (const file of files) {
        await mkdir(dirname(join(dir, file)), { recursive: true })
        await writeFile(join(dir, file), "a")
      }
      reported = new Set()
      unread.length = 0
      watcher = watchFiles(
        own.map((path) => join(dir, path)),
        () => {},
        (file) => reported.add(relative(dir, file).split(sep).join("/")),
        undefined,
        poll,
        {
          named: namedDirs(
            named.map((entry) => ({ ...entry, dir: join(dir, entry.dir) })),
            generated.map((path) => join(dir, path)),
          ),
          unread: (path) => unread.push(relative(dir, path)),
        },
      )
      expect(await watcher.armed(5_000)).toBe(true)
      // macOS reports the files written before the watch opened, seconds late; those must not count.
      if (process.platform === "darwin" && poll === undefined) await Bun.sleep(1_000)
      reported.clear()
    }
    const reports = async (file: string) => {
      await until(() => reported.has(file))
      expect([...reported]).toContain(file)
    }

    test("only the files that count are reported, and node_modules, .git and generated folders are not watched", async () => {
      dir = await mkdtemp(join(tmpdir(), "hamur-named-"))
      const packages = Array.from({ length: 300 }, (_, index) => `site/node_modules/pkg${index}/lib/index.js`)
      const before = process.platform === "linux" ? inotifyWatches() : 0
      await start(
        [
          "site/app/index.ts",
          "guide/a.md",
          "guide/deep/b.md",
          "other/c.md",
          "kit/node_modules/x/d.md",
          "out/e.md",
          ...packages,
        ],
        ["site"],
        [{ dir: ".", files: ["guide/**/*.md", "kit/**/*.md", "out/*.md"] }],
        ["out"],
      )
      if (process.platform === "linux") expect(inotifyWatches() - before).toBeLessThan(20)
      for (const file of [
        "other/c.md",
        "guide/a.txt",
        "kit/node_modules/x/d.md",
        "site/node_modules/pkg1/lib/index.js",
        "out/e.md",
      ])
        await writeFile(join(dir, file), "bb")
      await writeFile(join(dir, "site/app/index.ts"), "bb")
      await writeFile(join(dir, "guide/deep/b.md"), "bb")
      await reports("guide/deep/b.md")
      await reports("site/app/index.ts")
      await Bun.sleep(250)
      expect([...reported].filter((file) => !/^site(\/app)?$/.test(file)).sort()).toEqual([
        "guide/deep/b.md",
        "site/app/index.ts",
      ])
    }, 30_000)

    test("a folder that comes, goes or is moved reports its files", async () => {
      dir = await mkdtemp(join(tmpdir(), "hamur-named-"))
      await start(["docs/a.md", "elsewhere/guide/b.md"], [], [{ dir: "docs" }])
      await rename(join(dir, "elsewhere/guide"), join(dir, "docs/guide"))
      await reports("docs/guide/b.md")
      reported.clear()
      await writeFile(join(dir, "docs/guide/c.md"), "a")
      await reports("docs/guide/c.md")
      await Bun.sleep(250)
      reported.clear()
      await rename(join(dir, "docs/guide"), join(dir, "elsewhere/guide"))
      await reports("docs/guide/b.md")
      await reports("docs/guide/c.md")
    }, 30_000)

    test("a directory that is removed and made again, or made only later, is watched", async () => {
      dir = await mkdtemp(join(tmpdir(), "hamur-named-"))
      await start(["docs/a.md"], [], [{ dir: "docs" }, { dir: "late" }])
      await rm(join(dir, "docs"), { recursive: true })
      await reports("docs/a.md")
      reported.clear()
      for (const name of ["docs", "late"]) {
        await mkdir(join(dir, name, "new"), { recursive: true })
        await writeFile(join(dir, name, "new/b.md"), "a")
        await reports(`${name}/new/b.md`)
        await Bun.sleep(poll ? 250 : 1_500)
        reported.clear()
        await writeFile(join(dir, name, "new/b.md"), "bb")
        await reports(`${name}/new/b.md`)
      }
    }, 60_000)

    test.skipIf(process.platform === "win32" || process.getuid?.() === 0)(
      "a folder that cannot be read is named and left out, and the rest is watched",
      async () => {
        dir = await mkdtemp(join(tmpdir(), "hamur-named-"))
        const locked = [join(dir, "app/volume"), join(dir, "docs/volume")]
        for (const folder of locked) {
          await mkdir(folder, { recursive: true })
          await chmod(folder, 0)
        }
        try {
          await start(["app/pages/index.ts", "docs/a.md"], ["app"], [{ dir: "docs" }])
          await writeFile(join(dir, "docs/a.md"), "bb")
          await writeFile(join(dir, "app/pages/index.ts"), "bb")
          await reports("docs/a.md")
          await reports("app/pages/index.ts")
          if (process.platform === "linux" || poll)
            expect([...new Set(unread)].sort()).toEqual(["app/volume", "docs/volume"])
        } finally {
          for (const folder of locked) await chmod(folder, 0o755)
        }
      },
      30_000,
    )
  })

describe("watchFiles with poll", () => {
  let dir = ""
  let watcher: Watcher | undefined

  afterEach(async () => {
    watcher?.close()
    watcher = undefined
    await rm(dir, { recursive: true, force: true })
  })

  test("opens no fs.watch; an edit, an add and a delete are reported by the 100 ms poll", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-poll-"))
    await mkdir(join(dir, "app/pages"), { recursive: true })
    const page = join(dir, "app/pages/index.ts")
    const gone = join(dir, "app/pages/gone.ts")
    await writeFile(page, "a")
    await writeFile(gone, "a")
    const events: string[] = []
    watcher = watchFiles(
      [dir],
      () => {},
      (file) => events.push(file),
      undefined,
      100,
    )
    expect(await watcher.armed(5_000)).toBe(true)
    expect(watcher.watched()).toEqual([])
    const added = join(dir, "app/pages/added.ts")
    const started = Date.now()
    await writeFile(page, "bb")
    await until(() => events.includes(page), 5_000)
    expect(events).toContain(page)
    // real clock: the poll interval (100 ms) is the behaviour under test; the bound is over ten times it
    expect(Date.now() - started).toBeLessThan(1500)
    await writeFile(added, "x")
    await unlink(gone)
    await until(() => events.includes(added) && events.includes(gone), 5_000)
    expect(events).toContain(added)
    expect(events).toContain(gone)
  })

  test("a change made with utimes alone is reported", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-poll-"))
    const file = join(dir, "a.ts")
    await writeFile(file, "x")
    const events: string[] = []
    watcher = watchFiles(
      [dir],
      () => {},
      (changed) => events.push(changed),
      undefined,
      100,
    )
    await watcher.armed(5_000)
    const later = new Date(Date.now() + 5_000)
    await utimes(file, later, later)
    await until(() => events.includes(file), 300)
    expect(events).toEqual([file])
  })

  test("touch does not report its own change", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-poll-"))
    const file = join(dir, "a.ts")
    await writeFile(file, "x")
    const events: string[] = []
    watcher = watchFiles(
      [dir],
      () => {},
      (changed) => events.push(changed),
      undefined,
      50,
    )
    await watcher.armed(5_000)
    expect(await watcher.touch(file)).toBe(true)
    await Bun.sleep(250)
    expect(events).toEqual([])
  })

  test("a file under a top-level ignore glob raises no event", async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-poll-"))
    const ignore = createIgnore("_", [{ root: dir, rules: parseRules(["**/*.draft.*"], "glob") }])
    const events: string[] = []
    watcher = watchFiles(
      [dir],
      () => {},
      (file) => events.push(file),
      (file) => ignore.ignored(file),
      50,
    )
    await watcher.armed(5_000)
    const page = join(dir, "about.ts")
    await writeFile(join(dir, "about.draft.ts"), "x")
    await writeFile(page, "x")
    await until(() => events.includes(page), 1_000)
    await Bun.sleep(150)
    expect(events).toEqual([page])
  })

  test("poll: 10 fails validation, 300 and false pass", () => {
    expect(validateConfig({ devServer: { watch: { poll: 10 } } } as never)).toEqual([
      "devServer.watch.poll must be an integer of at least 50 milliseconds or false (got 10)",
    ])
    expect(validateConfig({ devServer: { watch: { poll: 300 } } })).toEqual([])
    expect(validateConfig({ devServer: { watch: { poll: false } } })).toEqual([])
  })
})

test("two snapshots name what was added, changed and removed, and leave out what the watcher ignores", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-snapshot-"))
  try {
    const shipped = join(dir, "node_modules/kit/public")
    const outside = join(dir, ".data/cache.json")
    for (const name of ["app", "node_modules/kit/public", ".data"]) await mkdir(join(dir, name), { recursive: true })
    for (const name of ["edited.ts", "removed.ts", "same.ts"]) await writeFile(join(dir, "app", name), "a")
    await writeFile(outside, "a")
    const paths = [dir, join(dir, "app"), shipped, outside]
    const skip = (file: string) => file.endsWith(".draft.ts")
    const before = await snapshotFiles(paths, skip)
    expect(changedBetween(before, await snapshotFiles(paths, skip))).toEqual([])
    await writeFile(join(dir, "app/edited.ts"), "bb")
    await writeFile(join(dir, "app/added.ts"), "a")
    await writeFile(join(dir, "app/a.draft.ts"), "a")
    await writeFile(join(dir, "node_modules/kit/index.js"), "a")
    await writeFile(join(shipped, "logo.svg"), "a")
    await writeFile(outside, "bb")
    await unlink(join(dir, "app/removed.ts"))
    expect(changedBetween(before, await snapshotFiles(paths, skip)).sort()).toEqual(
      [
        outside,
        join(dir, "app/added.ts"),
        join(dir, "app/edited.ts"),
        join(dir, "app/removed.ts"),
        join(shipped, "logo.svg"),
      ].sort(),
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

describe("wslPollNotice", () => {
  const microsoft = () => "Linux version 5.15.0-microsoft-standard-WSL2"

  test("names the drive of a /mnt path under WSL when no poll is set", () => {
    expect(wslPollNotice("/mnt/d/app", false, microsoft)).toBe(
      "Files under /mnt/d are not watched reliably from WSL; set devServer.watch.poll: 300",
    )
  })

  test("stays silent for a Linux path, a poll, or a kernel that is not WSL", () => {
    expect(wslPollNotice("/home/app", false, microsoft)).toBeUndefined()
    expect(wslPollNotice("/mnt/d/app", 300, microsoft)).toBeUndefined()
    expect(wslPollNotice("/mnt/d/app", false, () => "Linux version 6.8.0-generic")).toBeUndefined()
  })
})

describe("FileSet", () => {
  test("update names the paths under which a file was added or removed", async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-fileset-"))
    try {
      await mkdir(join(root, "public"))
      await mkdir(join(root, "app/pages"), { recursive: true })
      const set = new FileSet([join(root, "public"), join(root, "app/pages")])
      await set.scan()
      const png = join(root, "public/added.png")
      const page = join(root, "app/pages/about.ts")
      await writeFile(png, "x")
      await writeFile(page, "x")
      expect(await set.update([png, page, join(root, "elsewhere.txt")])).toEqual([png, page])
      expect(await set.update([png])).toEqual([])
      await rm(png)
      expect(await set.update([png])).toEqual([png])
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  test("a new directory above a tracked one counts the files below it, and its removal drops them", async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-fileset-"))
    try {
      const app = join(root, "app")
      const set = new FileSet([join(app, "pages"), join(app, "app.ts")])
      await set.scan()
      await mkdir(join(app, "pages"), { recursive: true })
      await writeFile(join(app, "pages/index.ts"), "x")
      await writeFile(join(app, "other.ts"), "x")
      expect(await set.update([app])).toEqual([app])
      expect(await set.update([app, join(app, "pages"), join(app, "pages/index.ts")])).toEqual([])
      await rm(app, { recursive: true })
      expect(await set.update([app])).toEqual([app])
      expect(await set.update([join(root, "server")])).toEqual([])
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
})
