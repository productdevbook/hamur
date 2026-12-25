import { lstatSync, readFileSync, readdirSync, rmSync, statSync, watch, type FSWatcher, type Stats } from "node:fs"
import { readdir, rm, stat, utimes, writeFile } from "node:fs/promises"
import { basename, dirname, join, relative, sep } from "node:path"
import type { NamedDirs } from "./named-dirs.ts"

export const IGNORED = new Set(["node_modules", ".hamur", ".output", ".git", ".data"])
const DEBOUNCE_MS = 50
const TEMP_NAME = /^(\..*|sed[A-Za-z0-9]{6})$/
const TEMP_SUFFIX = /(~|\.swp|\.swx|\.tmp)$/
const DOTENV = /^\.env(\..+)?$|^\.hamurignore$/
/** Written by `Watcher.armed` into each watched directory; never copied into a build. */
export const isProbeFile = (name: string) => name === ".hamur-probe" || /^\.hamur-probe-[\da-f-]{36}$/.test(name)
const PROBE_EVERY_MS = 100
const RESTART_MS = 5_000
/** All watches share one FSEvents stream there, which `fs.watch` stops and starts anew when one opens or closes: a save in between has no event. */
const RESTARTS_LOSE_EVENTS = process.platform === "darwin"
/** A recursive watch costs one inotify watch per folder there, `node_modules` included, so named directories are opened folder by folder. */
const WATCH_EACH_FOLDER = process.platform === "linux"
const RETURNED_EVERY_MS = 1_000

/** A request arriving during a scan may have saved a file already read. It can only join the next scan. */
export function batchScans(scan: () => Promise<void>): () => Promise<void> {
  let running = false
  let waiting: PromiseWithResolvers<void> | undefined

  async function run() {
    running = true
    try {
      await scan()
    } finally {
      const next = waiting
      waiting = undefined
      if (next) void run().then(next.resolve, next.reject)
      else running = false
    }
  }

  return () => (running ? (waiting ??= Promise.withResolvers<void>()).promise : run())
}

export function isIgnored(relative: string): boolean {
  const name = basename(relative)
  return (
    relative.split(/[\\/]/).some((segment) => IGNORED.has(segment)) ||
    TEMP_SUFFIX.test(name) ||
    (TEMP_NAME.test(name) && !DOTENV.test(name))
  )
}

export function isInside(file: string, dir: string): boolean {
  return file === dir || file.startsWith(dir.endsWith(sep) ? dir : dir + sep)
}

/** Whether a watch of `dirs` reports `path`: it is below one of them and no ignored folder hides it there. */
export function isWatched(path: string, dirs: Iterable<string>): boolean {
  return [...dirs].some((dir) => isInside(path, dir) && !isIgnored(relative(dir, path)))
}

export async function existingDirs(dirs: string[]): Promise<string[]> {
  const found = await Promise.all(
    dirs.map((dir) =>
      stat(dir).then(
        (info) => info.isDirectory(),
        () => false,
      ),
    ),
  )
  return dirs.filter((_, index) => found[index])
}

/** What `watchFiles` and `snapshotFiles` read beside the app's own directories. */
export interface WatchExtras {
  /** The `addWatchDir` directories; what the own directories cover is left to them. */
  named?: NamedDirs
  /** Called for a folder that cannot be read, which is left out; it may be called again for the same one. */
  unread?: (dir: string, code: string) => void
}

export interface WatchedDir {
  dir: string
  recursive: boolean
}

export interface Watcher {
  close(): void
  /** Reports a change to a file under the watched dirs as `fs.watch` would, for one the OS has not delivered yet. */
  notify(file: string): void
  /** Sets the mtime of a file to now without the poll reporting it; false when the file exists and cannot be touched. */
  touch(file: string): Promise<boolean>
  /** The `fs.watch` handles open now. */
  watched(): WatchedDir[]
  /**
   * Writes a probe file into the directory of each open watch until that watch reports it, then removes it; true once
   * every watch did, false after `ms`. The probe name is ignored, so it reports no change.
   */
  armed(ms: number): Promise<boolean>
}

const stamp = (info: { mtimeMs: number; size: number }) => info.mtimeMs + ":" + info.size

/** `dirs` without those inside another one, unless an ignored folder (`node_modules`) hides them there. */
function watchRoots(dirs: string[]): string[] {
  const covered = (dir: string, other: string) => isInside(dir, other) && !isIgnored(relative(other, dir))
  return dirs.filter(
    (dir, index) => !dirs.some((other, at) => at !== index && covered(dir, other) && (dir !== other || at < index)),
  )
}

const isDenied = (error: unknown): boolean => ["EACCES", "EPERM"].includes((error as NodeJS.ErrnoException).code ?? "")

/** Each path below `paths` (directories or files) and the named directories that `watchFiles` would report, with a stamp that a change replaces. */
export async function snapshotFiles(
  paths: string[],
  skip?: (file: string, directory?: boolean) => boolean,
  { named, unread }: WatchExtras = {},
  previous?: ReadonlyMap<string, string>,
): Promise<Map<string, string>> {
  const found = new Map<string, string>()
  const list = (dir: string) =>
    readdir(dir, { withFileTypes: true }).catch((error: unknown) => {
      if (isDenied(error) && !skip?.(dir, true)) unread?.(dir, (error as NodeJS.ErrnoException).code!)
      return []
    })
  async function walkNamed(dir: string): Promise<void> {
    if (!named!.enters(dir) || isWatched(dir, paths) || skip?.(dir, true)) return
    const entries = await list(dir)
    await Promise.all(
      entries.map(async (entry) => {
        const file = join(dir, entry.name)
        if (entry.isDirectory()) return walkNamed(file)
        // The globs and ignore rules of a running server are fixed. Recheck membership only for new paths.
        if (
          !previous?.has(file) &&
          (isIgnored(entry.name) || !named!.counts(file) || isWatched(file, paths) || skip?.(file))
        )
          return
        const info = await stat(file).catch(() => undefined)
        if (info?.isFile()) found.set(file, stamp(info))
      }),
    )
  }
  async function walk(root: string, dir: string): Promise<void> {
    const entries = await list(dir)
    await Promise.all(
      entries.map(async (entry) => {
        const file = join(dir, entry.name)
        if (isIgnored(relative(root, file)) || skip?.(file)) return
        if (entry.isDirectory()) {
          found.set(file, "dir")
          await walk(root, file)
        } else if (entry.isFile()) {
          const info = await stat(file).catch(() => undefined)
          if (info) found.set(file, stamp(info))
        }
      }),
    )
  }
  await snapshotPaths(watchRoots(paths), found, walk)
  await Promise.all((named?.dirs ?? []).map(walkNamed))
  return found
}

async function snapshotPaths(
  paths: string[],
  found: Map<string, string>,
  walk?: (root: string, dir: string) => Promise<void>,
): Promise<void> {
  await Promise.all(
    paths.map(async (path) => {
      const info = await stat(path).catch(() => undefined)
      if (info?.isFile()) found.set(path, stamp(info))
      else if (info) await walk?.(path, path)
    }),
  )
}

/** The paths added, changed or removed between two snapshots. */
export function changedBetween(before: Map<string, string>, after: Map<string, string>): string[] {
  return [
    ...[...after].filter(([file, value]) => before.get(file) !== value).map(([file]) => file),
    ...[...before.keys()].filter((file) => !after.has(file)),
  ]
}

/**
 * A short list of exact paths. Directory watches give prompt notice, but a save can have no event at all
 * (including while an unrelated watch restarts FSEvents). Compare only the listed files, never their siblings.
 */
export function watchFileList(onChange: (file: string) => void, poll?: number) {
  const watchers = new Map<string, FSWatcher>()
  let timer: ReturnType<typeof setInterval> | undefined
  let files = new Set<string>()
  let seen = new Map<string, string>()
  const events = new Set<string>()
  const check = batchScans(async () => {
    const current = files
    const reported = new Set(events)
    events.clear()
    const next = new Map<string, string>()
    await snapshotPaths([...current], next)
    if (files !== current) return
    // A real event still counts on a filesystem whose timestamps cannot distinguish two quick saves.
    for (const file of changedBetween(seen, next)) reported.add(file)
    seen = next
    for (const file of reported) onChange(file)
  })

  function update(paths: string[]) {
    const next = new Set(paths)
    for (const file of files) {
      if (next.has(file)) continue
      seen.delete(file)
      events.delete(file)
    }
    for (const file of next) {
      if (files.has(file)) continue
      try {
        const info = statSync(file)
        if (info.isFile()) seen.set(file, stamp(info))
      } catch {}
    }
    files = next
    const dirs = new Set(poll === undefined ? paths.map((file) => dirname(file)) : [])
    for (const [dir, watcher] of watchers) {
      if (dirs.has(dir)) continue
      watcher.close()
      watchers.delete(dir)
    }
    for (const dir of dirs) {
      if (watchers.has(dir)) continue
      try {
        try {
          const before = Date.now() - 60_000
          for (const name of readdirSync(dir)) {
            if (!isProbeFile(name)) continue
            const file = join(dir, name)
            const info = entryAt(file)
            if (info?.isFile() && info.size === 0 && info.mtimeMs < before) rmSync(file, { force: true })
          }
        } catch {}
        const watcher = watch(dir, (_event, name) => {
          if (name) {
            const file = join(dir, String(name))
            if (!files.has(file)) return
            events.add(file)
          }
          void check()
        })
        watcher.on("error", () => watcher.close())
        watchers.set(dir, watcher)
      } catch {}
    }
    if (files.size) timer ??= setInterval(check, poll ?? RETURNED_EVERY_MS)
    else {
      clearInterval(timer)
      timer = undefined
    }
  }

  return { update, close: () => update([]) }
}

const isDir = (path: string) => statSync(path, { throwIfNoEntry: false })?.isDirectory() === true

/** What is at `path`; nothing as well when a folder above it has become a file, which `throwIfNoEntry` does not cover. */
function entryAt(path: string): Stats | undefined {
  try {
    return lstatSync(path, { throwIfNoEntry: false })
  } catch {
    return undefined
  }
}

/** Tells one directory from another made later at the same path. */
function identity(dir: string): string | undefined {
  try {
    const info = statSync(dir)
    return info.isDirectory() ? `${info.dev}:${info.ino}:${info.birthtimeMs}` : undefined
  } catch {
    return undefined
  }
}

/**
 * Watches each directory and calls `onChange` with the absolute paths changed in each 50 ms burst; `onEvent` gets
 * each path at once, before the burst ends. A directory inside another is watched once, unless an ignored folder
 * (`node_modules`) hides it there. A root gets one watch of its own entries and one recursive watch per top-level
 * directory that is not ignored, so `node_modules` costs no watch. A path that `skip` answers true for (the `ignore` globs and
 * `.hamurignore` files) reports nothing. On macOS a top-level directory that comes or goes makes the other watches miss what is
 * saved at that moment, so the roots are then compared with what was last reported. With `poll` (ms), no `fs.watch` opens:
 * every `poll` ms the roots are walked and statted, and what was added, removed or changed since the last walk is reported as
 * the same events. A named directory outside them reports the files that count, never a folder, and is looked for every second,
 * so one that is made again or only later is watched from then on.
 */
export function watchFiles(
  dirs: string[],
  onChange: (files: string[]) => void,
  onEvent?: (file: string) => void,
  skip?: (file: string, directory?: boolean) => boolean,
  poll?: number,
  extras: WatchExtras = {},
): Watcher {
  const { named, unread } = extras
  const changed = new Set<string>()
  let timer: ReturnType<typeof setTimeout> | undefined
  const roots = watchRoots(dirs)
  const watchers = new Map<string, { watcher: FSWatcher; recursive: boolean }>()
  const probed = new Set<string>()
  const probes = new Set<string>()
  let probeSeen: (() => void) | undefined
  const seen = new Map<string, string>()
  let closed = false
  const record = (file: string) => {
    if (skip?.(file)) return
    onEvent?.(file)
    changed.add(file)
    clearTimeout(timer)
    timer = setTimeout(() => {
      const files = [...changed]
      changed.clear()
      if (poll === undefined && RESTARTS_LOSE_EVENTS) for (const file of files) remember(file)
      onChange(files)
    }, DEBOUNCE_MS)
  }

  function notify(file: string): void {
    if (
      roots.some((dir) => isInside(file, dir) && file !== dir && !isIgnored(relative(dir, file))) ||
      (named?.counts(file) && !isIgnored(basename(file)))
    )
      record(file)
  }

  function open(dir: string, recursive: boolean, listener: (filename: string) => void): void {
    const watcher = watch(dir, { recursive }, (_event, filename) => {
      if (!filename) return
      if (probes.has(String(filename)) && !probed.has(dir)) {
        probed.add(dir)
        probeSeen?.()
      }
      listener(String(filename))
    })
    watcher.on("error", () => unwatch(dir))
    watchers.set(dir, { watcher, recursive })
  }

  function unwatch(dir: string): void {
    watchers.get(dir)?.watcher.close()
    watchers.delete(dir)
    probed.delete(dir)
  }

  /** False when the folder cannot be read, which `unread` is told. */
  function watchTop(root: string, dir: string): boolean {
    try {
      open(dir, true, (filename) => {
        const file = join(dir, filename)
        if (!isIgnored(relative(root, file))) record(file)
      })
      return true
    } catch (error) {
      if (!isDenied(error)) throw error
      if (!skip?.(dir, true)) unread?.(dir, (error as NodeJS.ErrnoException).code!)
      return false
    }
  }

  /** True when `name` is a top-level directory that was already watched: its own watch reports what changed in it. */
  function syncTop(root: string, name: string): boolean {
    if (IGNORED.has(name)) return false
    const dir = join(root, name)
    const watched = watchers.has(dir)
    const exists = isDir(dir)
    const opened = exists && !watched && watchTop(root, dir)
    if (!exists && watched) unwatch(dir)
    if (opened || (!exists && watched)) void restarted(root)
    return watched && exists
  }

  /** Opens a watch on each top-level directory that has none yet; returns those directories. */
  function watchNewTops(root: string): string[] {
    return readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !IGNORED.has(entry.name) && !watchers.has(join(root, entry.name)))
      .map((entry) => join(root, entry.name))
      .filter((dir) => watchTop(root, dir))
  }

  const trees = (named?.dirs ?? []).filter((dir) => !isWatched(dir, roots))
  const recursive = new Set(
    WATCH_EACH_FOLDER ? [] : trees.filter((dir) => !trees.some((other) => other !== dir && isInside(dir, other))),
  )
  /** Each folder of the named directories that is read, with the names of its files that count. */
  const folders = new Map<string, { id: string; files: Set<string> }>()
  const reports = (file: string) => named!.counts(file) && !isWatched(file, roots) && !isIgnored(basename(file))

  /** Closes `top` and the folders below it; returns their files. */
  function leave(top: string): string[] {
    if (!folders.has(top)) return []
    const left: string[] = []
    for (const [dir, { files }] of [...folders]) {
      if (!isInside(dir, top)) continue
      unwatch(dir)
      folders.delete(dir)
      for (const name of files) left.push(join(dir, name))
    }
    return left
  }

  /** Reads `top` and the folders below it that are not known yet; returns their files. */
  function enter(top: string): string[] {
    const found: string[] = []
    for (const waiting = [top]; waiting.length;) {
      const dir = waiting.pop()!
      if (!named!.enters(dir) || isWatched(dir, roots) || skip?.(dir, true)) continue
      const id = identity(dir)
      if (id === undefined || folders.get(dir)?.id === id) continue
      found.push(...leave(dir))
      try {
        // Opened before the folder is read: a file made in between is in the list or has an event.
        if (WATCH_EACH_FOLDER || recursive.has(dir))
          open(dir, !WATCH_EACH_FOLDER, (name) => {
            for (const file of changedNamed(join(dir, name))) record(file)
          })
        if (WATCH_EACH_FOLDER) probed.add(dir)
        const files = new Set<string>()
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          const file = join(dir, entry.name)
          if (entry.isDirectory()) waiting.push(file)
          else if (reports(file)) {
            files.add(entry.name)
            found.push(file)
          }
        }
        folders.set(dir, { id, files })
      } catch (error) {
        if (watchers.has(dir)) unwatch(dir)
        const { code } = error as NodeJS.ErrnoException
        if (code !== "ENOENT" && code !== "ENOTDIR") unread?.(dir, code ?? String(error))
      }
    }
    return found
  }

  /** The files an event of `path` stands for: itself, or those of a folder that came or went. */
  function changedNamed(path: string): string[] {
    const info = entryAt(path)
    if (info?.isDirectory()) return enter(path)
    const left = leave(path)
    const files = folders.get(dirname(path))?.files
    const name = basename(path)
    if (!info) return files?.delete(name) ? [...left, path] : left
    if (!reports(path)) return left
    files?.add(name)
    return [...left, path]
  }

  /** Opens each named directory that came, and closes one that went or was replaced. */
  function checkNamed(): string[] {
    const changed: string[] = []
    for (const dir of trees) {
      if (identity(dir) === folders.get(dir)?.id) continue
      changed.push(...leave(dir), ...enter(dir))
      if (folders.has(dir)) void restarted(dir)
    }
    return changed
  }

  function remember(file: string): void {
    const info = entryAt(file)
    if (info?.isDirectory()) seen.set(file, "dir")
    else if (info?.isFile()) seen.set(file, stamp(info))
    else if (seen.has(file) && seen.get(file) !== "dir") seen.delete(file)
    else for (const known of [...seen.keys()]) if (isInside(known, file)) seen.delete(known)
  }

  let restarts = 0
  /** Reports what changed while the watches were restarted, once the watch of `root` reports again. */
  async function restarted(root: string): Promise<void> {
    if (!RESTARTS_LOSE_EVENTS) return
    const restart = ++restarts
    probed.delete(root)
    await arm(RESTART_MS, root)
    await ready
    const next = await snapshotFiles(roots, skip, extras)
    if (closed || restart !== restarts) return
    for (const file of changedBetween(seen, next)) record(file)
  }

  let pollTimer: ReturnType<typeof setInterval> | undefined
  if (poll !== undefined) {
    let walking = false
    const ready = snapshotFiles(roots, skip, extras).then((first) => {
      if (closed) return
      for (const [file, value] of first) seen.set(file, value)
      pollTimer = setInterval(() => {
        if (walking) return
        walking = true
        snapshotFiles(roots, skip, extras)
          .then((next) => {
            if (closed) return
            for (const file of changedBetween(seen, next)) record(file)
            seen.clear()
            for (const [file, value] of next) seen.set(file, value)
          })
          .catch(() => {})
          .finally(() => {
            walking = false
          })
      }, poll)
    })
    return {
      close() {
        closed = true
        clearInterval(pollTimer)
        clearTimeout(timer)
      },
      notify,
      async touch(file) {
        const info = await stat(file).catch(() => undefined)
        if (!info?.isFile()) return true
        const now = new Date()
        try {
          await utimes(file, now, now)
        } catch {
          return false
        }
        const after = await stat(file).catch(() => undefined)
        if (after && seen.has(file)) seen.set(file, stamp(after))
        return true
      },
      watched: () => [],
      armed: async () => {
        await ready
        return true
      },
    }
  }

  for (const root of roots) {
    open(root, false, (name) => {
      // FSEvents can lose the event of a new directory and report only a change of the watched directory, under its own name.
      if (name === basename(root) && isDir(root)) {
        const opened = watchNewTops(root)
        for (const dir of opened) record(dir)
        if (opened.length) void restarted(root)
      }
      if (syncTop(root, name) || isIgnored(name)) return
      record(join(root, name))
    })
    watchNewTops(root)
  }
  for (const dir of trees) enter(dir)
  const namedTimer = trees.length
    ? setInterval(() => {
        for (const file of checkNamed()) record(file)
      }, RETURNED_EVERY_MS)
    : undefined
  const ready = RESTARTS_LOSE_EVENTS
    ? snapshotFiles(roots, skip, extras).then((first) => {
        for (const [file, value] of first) if (!seen.has(file)) seen.set(file, value)
      })
    : undefined

  async function arm(ms: number, only?: string): Promise<boolean> {
    const end = Date.now() + ms
    const written: string[] = []
    const names: string[] = []
    const unwritable = new Set<string>()
    try {
      while (true) {
        const pending = [...watchers.keys()].filter(
          (dir) => (only === undefined || dir === only) && !probed.has(dir) && !unwritable.has(dir),
        )
        if (!pending.length) return true
        const left = end - Date.now()
        if (left <= 0) return false
        const name = `.hamur-probe-${crypto.randomUUID()}`
        names.push(name)
        probes.add(name)
        await Promise.all(
          pending.map(async (dir) => {
            const file = join(dir, name)
            try {
              await writeFile(file, "", { flag: "wx" })
              written.push(file)
            } catch {
              unwritable.add(dir)
            }
          }),
        )
        // A watch can report its probe before the write promise settles.
        const waiting = () => pending.some((dir) => !probed.has(dir) && !unwritable.has(dir))
        if (!waiting()) continue
        await new Promise<void>((done) => {
          const timer = setTimeout(done, Math.min(PROBE_EVERY_MS, left))
          probeSeen = () => {
            if (waiting()) return
            clearTimeout(timer)
            done()
          }
        })
        probeSeen = undefined
      }
    } finally {
      for (const name of names) probes.delete(name)
      await Promise.all(written.map((file) => rm(file, { force: true }).catch(() => {})))
    }
  }

  return {
    close() {
      closed = true
      clearTimeout(timer)
      clearInterval(namedTimer)
      for (const dir of [...watchers.keys()]) unwatch(dir)
    },
    notify,
    touch: async () => true,
    watched: () => [...watchers].map(([dir, { recursive }]) => ({ dir, recursive })),
    armed: (ms) => arm(ms),
  }
}

async function kind(path: string): Promise<"file" | "dir" | undefined> {
  const info = await stat(path).catch(() => undefined)
  return info?.isFile() ? "file" : info?.isDirectory() ? "dir" : undefined
}

/** Tracks which files exist below the structural directories and which structural files (`app/app.<ext>`, `app/error.<ext>`, `app/app.config.<ext>`) exist. */
export class FileSet {
  private files = new Set<string>()

  constructor(private dirs: string[]) {}

  async scan(): Promise<void> {
    this.files.clear()
    for (const dir of this.dirs) await this.add(dir)
  }

  private async add(dir: string): Promise<void> {
    const type = await kind(dir)
    if (type === "file") this.files.add(dir)
    if (type !== "dir") return
    for await (const file of new Bun.Glob("**/*").scan({ cwd: dir, absolute: true, dot: true })) this.files.add(file)
  }

  /**
   * Updates the set for the changed paths; returns those under which a file was added or removed. A new directory that
   * holds a tracked one (`app/` made with `app/pages/` in one `mkdir -p`) counts with what that one holds now.
   */
  async update(paths: string[]): Promise<string[]> {
    const changed: string[] = []
    for (const path of paths) {
      const within = this.dirs.some((dir) => isInside(path, dir))
      const holds = this.dirs.filter((dir) => isInside(dir, path))
      if (!within && !holds.length) continue
      const type = await kind(path)
      if (type === "file") {
        if (!this.files.has(path)) changed.push(path)
        this.files.add(path)
      } else if (type === "dir") {
        const before = this.files.size
        for (const dir of within ? [path] : holds) await this.add(dir)
        if (this.files.size !== before) changed.push(path)
      } else {
        const before = this.files.size
        for (const file of this.files) if (isInside(file, path)) this.files.delete(file)
        if (this.files.size !== before) changed.push(path)
      }
    }
    return changed
  }
}

/** The line to log once when `rootDir` is a Windows drive seen from WSL and no poll is set; `version` reads `/proc/version`. */
export function wslPollNotice(
  rootDir: string,
  poll: number | false,
  version: () => string = () => readFileSync("/proc/version", "utf8"),
): string | undefined {
  if (poll !== false) return undefined
  const drive = /^\/mnt\/([a-z])\//i.exec(rootDir.replaceAll("\\", "/"))?.[1]
  if (drive === undefined) return undefined
  let text = ""
  try {
    text = version()
  } catch {
    return undefined
  }
  if (!/microsoft/i.test(text)) return undefined
  return "Files under /mnt/" + drive + " are not watched reliably from WSL; set devServer.watch.poll: 300"
}
