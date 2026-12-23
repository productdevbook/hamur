import { isAbsolute, relative, resolve, sep } from "node:path"
import {
  addAppPlugin,
  addDevServerHandler,
  addWatchDir,
  createResolver,
  DiagnosticError,
  useDevChannel,
  useLogger,
  type HamurContext,
} from "hamur/kit"
import type { CollectionDefinition, ContentConfig, ContentEntry, LoadedContentConfig, SourceOptions } from "../types.ts"
import { globSource } from "../loaders/glob.ts"
import { isOpen } from "../runtime/grant.ts"
import { parseRefreshBody } from "../runtime/refresh-body.ts"
import { chunkFile, publicIn } from "./access.ts"
import { rowsOnly } from "./db.ts"
import { DEV_ROUTE, REFRESH_ROUTE } from "./dev-route.ts"
import type { ContentIndex } from "./index.ts"
import { searchIndexOf } from "../runtime/search-index.ts"

export interface ContentUpdate {
  collection: string
  id: string
}

export interface ContentFailure {
  collection: string
  /** The failing file, relative to the root. */
  file: string
  /** The message, which names the file and the field. */
  message: string
}

/** A file whose error is gone: its collection read cleanly again, with the file fixed or removed. */
export interface ContentFixed {
  collection: string
  file: string
}

const isInside = (file: string, dir: string): boolean => {
  const path = relative(dir, file)
  return path !== "" && !path.startsWith("..") && !isAbsolute(path)
}

/** The sources of a collection, or the one its `glob()` loader stands for; a remote source's files are not watched. */
function sourcesOf(collection: CollectionDefinition): SourceOptions[] {
  const source = collection.source ?? globSource(collection.loader)
  if (source === undefined) return []
  return (Array.isArray(source) ? source : [source]).flatMap((item) =>
    typeof item === "string" ? [{ include: item }] : item.repository === undefined ? [item] : [],
  )
}

const shownOf = (rootDir: string, file: string): string => relative(rootDir, file).split(sep).join("/")

/** `file` below the source's `cwd`, when its `include` matches and no `exclude` does. */
function matchOf(
  source: SourceOptions,
  rootDir: string,
  file: string,
): { stem: string; extension: string } | undefined {
  const cwd = resolve(rootDir, "content", source.cwd ?? "")
  if (!isInside(file, cwd)) return undefined
  const path = relative(cwd, file).split(sep).join("/")
  if (
    !new Bun.Glob(source.include).match(path) ||
    (source.exclude ?? []).some((pattern) => new Bun.Glob(pattern).match(path))
  )
    return undefined
  const dot = path.lastIndexOf(".")
  const extension = dot > path.lastIndexOf("/") ? path.slice(dot + 1) : ""
  return { stem: extension ? path.slice(0, dot) : path, extension }
}

/** The globs of the `.navigation.yml` files above a page that `include` matches. */
function navigationGlobs(include: string): string[] {
  const name = ".navigation.{yml,yaml}"
  const folders = include
    .replace(/^(?:\.\/)+/, "")
    .split("/")
    .slice(0, -1)
  if (folders.some((folder) => folder.includes("\\") || folder.split("{").length !== folder.split("}").length))
    return [`**/${name}`]
  return folders.map((_, index) => [...folders.slice(0, index + 1), name].join("/"))
}

/** The directory of each source, absolute, with the globs of the files it reads; none for a remote source or a loader other than `glob()`. */
export function sourceDirs(config: ContentConfig, rootDir: string): Array<{ dir: string; files?: string[] }> {
  return Object.values(config.collections).flatMap((collection) =>
    sourcesOf(collection).flatMap(({ cwd, include, exclude = [] }) => {
      const dir = resolve(rootDir, "content", cwd ?? "")
      if (include.startsWith("!")) return [{ dir }]
      const navigation = collection.type === "page" ? navigationGlobs(include) : []
      return [
        { dir, files: [include, ...exclude.map((pattern) => `!${pattern}`)] },
        ...(navigation.length ? [{ dir, files: navigation }] : []),
      ]
    }),
  )
}

/** The collections a saved file may change: those with a source that matches it, and any loader collection when it is below `content/`. */
export function collectionsOf(config: ContentConfig, rootDir: string, file: string): string[] {
  const content = resolve(rootDir, "content")
  return Object.entries(config.collections)
    .filter(
      ([, collection]) =>
        (collection.loader !== undefined && isInside(file, content)) ||
        sourcesOf(collection).some((source) => matchOf(source, rootDir, file)),
    )
    .map(([name]) => name)
}

/** The ids of the entries `file` gives a collection of a source or `glob()`: its stem, and `<stem>/<n>` for an array file. */
export function fileIds(
  collection: CollectionDefinition,
  rootDir: string,
  file: string,
  entries: readonly ContentEntry[],
): string[] {
  const ids = new Set<string>()
  for (const source of sourcesOf(collection)) {
    const match = matchOf(source, rootDir, file)
    if (match)
      for (const entry of entries)
        if (entry.stem === match.stem && entry.extension === match.extension) ids.add(entry.id)
  }
  return [...ids]
}

/** The ids added, removed or changed between two reads of a collection. */
export function changedIds(before: readonly ContentEntry[], after: readonly ContentEntry[]): string[] {
  const old = new Map(before.map((entry) => [entry.id, JSON.stringify(entry)]))
  const ids: string[] = []
  for (const entry of after) {
    if (old.get(entry.id) !== JSON.stringify(entry)) ids.push(entry.id)
    old.delete(entry.id)
  }
  return [...ids, ...old.keys()]
}

export interface ContentUpdaterOptions {
  config: ContentConfig
  rootDir: string
  index: Pick<ContentIndex, "read" | "rebuild">
  update(update: ContentUpdate): void
  fail(failure: ContentFailure): void
  fixed(fixed: ContentFixed): void
}

export interface ContentUpdater {
  /** Queues `file`; resolves when every queued file is handled, `undefined` when no collection reads it. */
  changed(file: string): Promise<void> | undefined
  /** Queues `names` to be read again, loaders run again; a collection of rows only, read at run time, is skipped. Resolves when every queued collection is handled. */
  refresh(names: readonly string[]): Promise<void>
  /** The errors still standing, one per collection and file, for a page that loads after they were sent. */
  errors(): ContentFailure[]
}

/**
 * Rebuilds the collections of each saved file one at a time, so a slow parse is never overtaken by an older
 * one; files saved while a rebuild runs wait and are read together in the next one.
 */
export function createContentUpdater({
  config,
  rootDir,
  index,
  update,
  fail,
  fixed,
}: ContentUpdaterOptions): ContentUpdater {
  const pending = new Map<string, Set<string>>()
  const errors = new Map<string, ContentFailure>()
  let running: Promise<void> | undefined
  const keyOf = (collection: string, file: string) => `${collection}\0${file}`

  /** The file a message names (a line of it starts with `<file>:`) among the saved ones and those already failing; else the last saved. */
  function failingFile(name: string, message: string, files: string[]): string {
    const known = [
      ...files.map((file) => shownOf(rootDir, file)),
      ...[...errors.values()].filter((error) => error.collection === name).map((error) => error.file),
    ]
    const last = files.at(-1)
    return (
      known.find((file) => message.split("\n").some((line) => line.startsWith(`${file}:`))) ??
      (last === undefined ? "content.config.ts" : shownOf(rootDir, last))
    )
  }

  async function run(name: string, files: string[]): Promise<void> {
    const before = (await index.read())[name] ?? []
    let after: ContentEntry[]
    try {
      after = await index.rebuild(name)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const named = error instanceof DiagnosticError ? (error.at ? `${error.at}: ${error.text}` : error.text) : message
      const failure = { collection: name, file: failingFile(name, named, files), message }
      errors.set(keyOf(name, failure.file), failure)
      fail(failure)
      return
    }
    for (const [key, error] of errors) {
      if (error.collection !== name) continue
      errors.delete(key)
      fixed({ collection: name, file: error.file })
    }
    const ids = new Set(changedIds(before, after))
    for (const file of files) for (const id of fileIds(config.collections[name]!, rootDir, file, after)) ids.add(id)
    for (const id of ids) update({ collection: name, id })
  }

  async function drain(): Promise<void> {
    try {
      for (let next = pending.entries().next(); !next.done; next = pending.entries().next()) {
        const [name, files] = next.value
        pending.delete(name)
        await run(name, [...files])
      }
    } finally {
      running = undefined
    }
  }

  return {
    errors: () => [...errors.values()],
    changed(file) {
      const names = collectionsOf(config, rootDir, file)
      if (!names.length) return undefined
      for (const name of names) pending.set(name, (pending.get(name) ?? new Set()).add(file))
      return (running ??= drain())
    },
    refresh(names) {
      const read = names.filter((name) => !rowsOnly(config.collections[name]!))
      if (!read.length) return Promise.resolve()
      for (const name of read) if (!pending.has(name)) pending.set(name, new Set())
      return (running ??= drain())
    },
  }
}

/** Whether the dev route answers `<kind>/<name>.json`: a chunk of an exposed collection that everyone reads and the index holds, a search index of an exposed collection that has one. */
export function devRouteServes(
  config: ContentConfig,
  kind: "chunks" | "search",
  name: string,
  search: readonly string[],
): boolean {
  const collection = Object.hasOwn(config.collections, name) ? config.collections[name]! : undefined
  if (!collection || collection.expose === false || !isOpen(collection)) return false
  return kind === "search" ? search.includes(name) : !rowsOnly(collection)
}

/** Names the files of the sources, so a build sees a changed file. Under `hamur dev`, a saved content file updates the dev index and the pages that read it. */
export function setupDev(
  hamur: HamurContext,
  config: LoadedContentConfig,
  index: ContentIndex,
  search: readonly string[],
): void {
  const { rootDir } = hamur.options
  for (const { dir, files } of sourceDirs(config, rootDir)) addWatchDir(dir, files ? { files } : {})
  if (!hamur.options.dev) return
  const logger = useLogger("content")
  const channel = useDevChannel()
  const updater = createContentUpdater({
    config,
    rootDir,
    index,
    update: (update) => channel.send("content:update", update),
    fail: (failure) => {
      logger.error(failure.message)
      channel.send("content:error", failure)
    },
    fixed: (fixed) => channel.send("content:fixed", fixed),
  })

  addDevServerHandler({
    route: DEV_ROUTE,
    handler: async (request) => {
      const pathname = new URL(request.url).pathname
      if (pathname.endsWith(`${DEV_ROUTE}/errors.json`))
        return Response.json(updater.errors(), { headers: { "cache-control": "no-store" } })
      const match = /\/(chunks|search)\/([^/]+)\.json$/.exec(pathname)
      if (!match) return undefined
      const kind = match[1] as "chunks" | "search"
      const name = match[2]!
      if (!devRouteServes(config, kind, name, search)) return undefined
      const isPublic = publicIn(hamur)
      const held = rowsOnly(config.collections[name]!) ? [] : (await index.read())[name]!
      const entries = held.filter((entry) => isPublic(entry, chunkFile(hamur)))
      return Response.json(kind === "chunks" ? entries : searchIndexOf(entries), {
        headers: { "cache-control": "no-store" },
      })
    },
  })
  addDevServerHandler({
    route: REFRESH_ROUTE,
    handler: async (request) => {
      if (request.method !== "POST" || !new URL(request.url).pathname.endsWith(REFRESH_ROUTE)) return undefined
      let requested: string[] | undefined
      try {
        requested = parseRefreshBody(await request.text()).collections
      } catch {
        return undefined
      }
      if (requested?.some((name) => !Object.hasOwn(config.collections, name) && !Object.hasOwn(config.live, name)))
        return undefined
      await updater.refresh(
        (requested ?? Object.keys(config.collections)).filter((name) => Object.hasOwn(config.collections, name)),
      )
      return undefined
    },
  })
  addAppPlugin({ src: createResolver(import.meta.url).resolve("../runtime/dev-plugin.ts"), mode: "client" })

  hamur.hooks.hook("dev:change", async (change) => {
    if (!collectionsOf(config, rootDir, change.file).length) return
    if (
      await index.read().then(
        () => false,
        () => true,
      )
    ) {
      index.reset()
      try {
        await index.read()
      } catch (error) {
        logger.error(error instanceof Error ? error.message : String(error))
        return
      }
      change.rebuildServer = true
      change.reload = true
      return
    }
    await updater
      .changed(change.file)
      ?.catch((error: unknown) => logger.error(error instanceof Error ? error.message : String(error)))
  })
}
