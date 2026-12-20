import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { dataProblem, documentProblem, isRoot, placeText } from "../body.ts"
import type { AdminMedia } from "../server/media.ts"
import {
  contentsOf,
  ENTRIES_FILE,
  isFileEdit,
  isLiveRow,
  optionalTextIn,
  rowsOf,
  textIn,
  type ArchiveContents,
  type ArchivedFile,
} from "./archive-contents.ts"
import { writeTo } from "./download.ts"
import { isRecord } from "./fields.ts"
import { hashOf } from "./hash.ts"
import type { Target } from "./outline.ts"
import { grouped, plural, printable, Refusals, summaryOf, tellFates } from "./report.ts"
import type { Entry, NewEntry, Site } from "./site.ts"
import { Tally } from "./tally.ts"
import { untar, type ArchiveFile } from "./untar.ts"
import { createDraft, finishDraft, unfinished, type Created } from "./writer.ts"

export interface ArchiveRun {
  /** The bytes of the tar, from its start each time. */
  read(): AsyncIterable<Uint8Array<ArrayBuffer>>
  /** Unset in a dry run: then nothing is sent to the site. */
  site: Site | undefined
  out(line: string): void
  /** The error that ends the import for a problem of the file, and for one of the site. */
  failFile(problem: string): Error
  failSite(problem: string): Error
  now?: Date
}

type Row = Record<string, unknown>

/** The id of a file in a text, and the version a URL of it names. */
const MEDIA = /(?<![0-9a-f-])([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?![0-9a-f-])(?:\.\d+(?=\.[a-z0-9]))?/g

/** `value` with the new id of each file it names; a file is at its first version again. */
function renamed<T>(value: T, ids: ReadonlyMap<string, string>): T {
  if (!ids.size || value === undefined) return value
  const text = JSON.stringify(value).replace(MEDIA, (whole, id: string) => {
    const to = ids.get(id)
    return to === undefined ? whole : whole === id ? to : `${to}.1`
  })
  return JSON.parse(text) as T
}

/** A path as a URL holds it, with a `?` or a `#` of the path written out. */
const asURL = (path: string) => path.split("/").map(encodeURIComponent).join("/")

/**
 * Writes an archive of `hamur cms export` to a site by the writes an editor makes: the collections made in the admin, the files under new ids, the
 * entries that name them, the menus, the redirects and the settings the site lacks. What is there is never written over, so a second run passes over it and
 * finishes what a stopped one left. Resolves to the exit code.
 */
export async function importArchive(run: ArchiveRun): Promise<number> {
  const { site, now = new Date() } = run
  const say = (line: string) => run.out(printable(line))
  const failFile = (problem: string) => run.failFile(printable(problem))
  const files = () => untar(run.read(), failFile)
  const contents = await contentsOf(files(), now, failFile)
  const refusals = new Refusals(say)
  if (site) await makeCollections(site, contents, run.failSite, say)
  const dir = await mkdtemp(join(tmpdir(), "hamur-import-"))
  try {
    const media = await bringMedia(site, files(), contents, join(dir, "file"), say)
    const entries = await writeEntries({ site, files, contents, ids: media.ids, refusals, now, say, failFile })
    const menus = await writeMenus(site, contents, media.ids, refusals, say)
    const redirects = await writeRedirects(site, contents, media.ids, say)
    await writeSettings(site, contents, media.ids, refusals, say)

    tellFates(entries.made, say)
    for (const [why, { count, first }] of entries.drafts.names)
      say(
        `draft, since ${count === 1 ? "it was" : "they were"} ${why}: ${plural(count, "entry", "entries")}, first ${first}`,
      )
    if (menus) say(`menus: ${grouped(menus)}`)
    if (redirects) say(`redirects: ${grouped(redirects)}`)
    tellLeftOut(contents, say)
    refusals.tell()
    say(
      summaryOf({
        isDry: site === undefined,
        collections: entries.made,
        media: media.made,
        skipped: entries.skipped + media.there,
        refused: refusals.count,
      }),
    )
    return refusals.count || media.left ? 1 : 0
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** Makes the collections of the archive that the site does not have; fails while nothing is written when one that entries need is missing. */
async function makeCollections(
  site: Site,
  { collections, entries }: ArchiveContents,
  failSite: (problem: string) => Error,
  say: (line: string) => void,
): Promise<void> {
  const there = new Map((await site.collections()).map((collection) => [collection.name, collection] as const))
  const archived = new Set(collections.map(({ name }) => name))
  for (const [name, count] of entries)
    if (!there.has(name) && !archived.has(name))
      throw failSite(
        `has no collection named ${JSON.stringify(name)}, of which the archive has ${plural(count, "entry", "entries")}; add it to the content.config.ts of the app`,
      )
  for (const collection of collections) {
    const own = there.get(collection.name)
    if (own) {
      if (own.type !== collection.type || own.singleton !== collection.singleton)
        throw failSite(`has another collection named ${JSON.stringify(collection.name)}, of the type ${own.type}`)
      if (!Bun.deepEquals(own.schema, collection.schema))
        say(`kept: the collection ${collection.name} of the site, whose fields are others than in the archive`)
      continue
    }
    const { status, problem } = await site.createCollection(collection)
    if (problem !== undefined && status !== 409)
      throw failSite(`refused the collection ${JSON.stringify(collection.name)}: ${problem}`)
  }
}

interface Media {
  /** The id each file of the archive has on the site. */
  ids: Map<string, string>
  made: number
  there: number
  left: number
}

/**
 * Uploads the files of the archive. One the site has in the same folder, of the same name but for a number, with the same bytes, is that of an earlier run and
 * not uploaded again.
 */
async function bringMedia(
  site: Site | undefined,
  files: AsyncIterable<ArchiveFile>,
  { media }: ArchiveContents,
  path: string,
  say: (line: string) => void,
): Promise<Media> {
  const result: Media = { ids: new Map(), made: 0, there: 0, left: 0 }
  const refused = new Refusals(say)
  const folders = new Map<string, AdminMedia[]>()
  const claimed = new Set<string>()
  const met = new Set<string>()

  async function found({ name, folder, type }: ArchivedFile, bytes: number): Promise<string | undefined> {
    let listed = folders.get(folder)
    if (!listed) folders.set(folder, (listed = await site!.files({ folder })))
    const isSame = (file: AdminMedia) => file.type === type && file.bytes === bytes && !claimed.has(file.id)
    const isNamed = (own: string) => own === name || own.replace(/-\d+(?=(?:\.[^.]{1,19})?$)/, "") === name
    const candidates = listed.filter((file) => isSame(file) && isNamed(file.name))
    if (!candidates.length) return undefined
    const hash = await hashOf(Bun.file(path).stream())
    for (const file of candidates.sort((one, two) => Number(two.name === name) - Number(one.name === name)))
      if ((await site!.hashOf(file)) === hash) return file.id
    return undefined
  }

  for await (const file of files) {
    const id = /^media\/([^/]+)\.[a-z0-9]+$/.exec(file.name)?.[1]
    const row = id === undefined ? undefined : media.get(id)
    if (!row || met.has(row.id)) continue
    met.add(row.id)
    if (!site) {
      result.made++
      continue
    }
    await writeTo(path, file.body, file.size)
    const there = await found(row, file.size)
    if (there !== undefined) {
      claimed.add(there)
      result.ids.set(row.id, there)
      result.there++
      continue
    }
    const { name, folder, type, alt, focal } = row
    const made = await site.upload(path, { name, folder, type, bytes: file.size, alt, ...(focal ? { focal } : {}) })
    if ("problem" in made) refused.add("left out", folder === "" ? name : `${folder}/${name}`, made.problem)
    else {
      result.ids.set(row.id, made.id)
      result.made++
    }
  }
  for (const { id, name } of media.values())
    if (!met.has(id)) refused.add("left out", name, "the archive does not have its bytes")
  refused.tell()
  result.left = refused.count
  return result
}

interface EntriesRun {
  site: Site | undefined
  files(): AsyncIterable<ArchiveFile>
  contents: ArchiveContents
  ids: ReadonlyMap<string, string>
  refusals: Refusals
  now: Date
  say(line: string): void
  failFile(problem: string): Error
}

interface EntriesReport {
  made: Map<string, Tally>
  /** Why some that visitors could read once are drafts. */
  drafts: Tally
  skipped: number
}

/** What becomes of the entry of a row, and why one that was more than a draft is one. */
function targetOf(row: Row, now: Date): { target: Target; because?: string } {
  if (row.trashed_at !== null && row.trashed_at !== undefined) return { target: { to: "trash" } }
  if (!isLiveRow(row, now))
    return {
      target: { to: "draft" },
      ...(row.status === "archived"
        ? { because: "archived" }
        : row.status === "draft"
          ? {}
          : { because: "past its end" }),
    }
  const at = typeof row.published_at === "string" ? row.published_at : undefined
  return {
    target: {
      to: at !== undefined && new Date(at) > now ? "scheduled" : "published",
      ...(at === undefined ? {} : { at }),
      ...(typeof row.unpublish_at === "string" ? { until: row.unpublish_at } : {}),
    },
  }
}

async function writeEntries({
  site,
  files,
  contents,
  ids,
  refusals,
  now,
  say,
  failFile,
}: EntriesRun): Promise<EntriesReport> {
  const report: EntriesReport = {
    made: new Map([...contents.entries.keys()].map((name) => [name, new Tally()])),
    drafts: new Tally(),
    skipped: 0,
  }

  async function write(row: Row, at: string): Promise<void> {
    const collection = textIn(row, "collection", at, failFile)
    const id = textIn(row, "id", at, failFile)
    const named = `${collection}/${id}`
    const refuse = (problem: string) => refusals.add("not imported", named, problem)
    const { target, because } = targetOf(row, now)
    const { data, body } = row
    if (!isRecord(data)) throw failFile(`is damaged: ${at} has no data`)
    const problem =
      (body === null || body === undefined ? undefined : documentProblem(body, ["body"])) ?? dataProblem(data, isRoot)
    if (problem) return refuse(`${placeText(problem.path)}: ${problem.message}`)
    const locale = optionalTextIn(row, "locale", at, failFile) ?? ""
    const source = optionalTextIn(row, "translation_of", at, failFile)
    const entry: NewEntry = {
      id,
      path: optionalTextIn(row, "path", at, failFile),
      ...(locale === "" ? {} : { locale }),
      ...renamed({ data, ...(body === null || body === undefined ? {} : { body }) }, ids),
    }
    if (site) {
      const draftOf = (there: Entry) => unfinished(there, entry, target)
      let created: Created
      if (source === null) created = await createDraft(site, collection, entry, target, draftOf)
      else {
        created = await createDraft(site, collection, { ...entry, translationOf: source }, target, draftOf)
        if (created.problem !== undefined) {
          const { problem } = created
          created = await createDraft(site, collection, entry, target, draftOf)
          if (created.version !== undefined) say(`no translation of ${source} any more: ${named}: ${problem}`)
        }
      }
      if (created.isThere) return void report.skipped++
      if (created.problem !== undefined) return refuse(created.problem)
      if (created.lostPath) say(`without its path: ${named}: another entry has ${entry.path}`)
      const left = await finishDraft(site, collection, id, created.version, target)
      if (left !== undefined) return refusals.add("left as a draft", named, left)
    }
    report.made.get(collection)!.add(target.to, named)
    if (because !== undefined) report.drafts.add(because, named)
  }

  // A translation names its source, so it is written once every source is there.
  for (const isTranslation of contents.hasTranslations ? [false, true] : [false])
    for await (const file of files()) {
      if (file.name !== ENTRIES_FILE) continue
      for await (const { row, at } of rowsOf(file, failFile))
        if (!isFileEdit(row) && (typeof row.translation_of === "string") === isTranslation) await write(row, at)
      break
    }
  return report
}

async function writeMenus(
  site: Site | undefined,
  { menus }: ArchiveContents,
  ids: ReadonlyMap<string, string>,
  refusals: Refusals,
  say: (line: string) => void,
): Promise<number> {
  let made = 0
  for (const { name, items } of menus) {
    const answer = await site?.createMenu({ name, items: renamed(items, ids) })
    if (answer?.problem === undefined) made++
    else if (answer.status === 409) say(`kept: the menu ${name} of the site`)
    else refusals.add("not imported", `the menu ${name}`, answer.problem)
  }
  return made
}

async function writeRedirects(
  site: Site | undefined,
  { redirects }: ArchiveContents,
  ids: ReadonlyMap<string, string>,
  say: (line: string) => void,
): Promise<number> {
  let made = 0
  for (const { from, to, status } of redirects) {
    if (to === undefined) {
      say(`no redirect from ${from}: the entry it leads to is not public`)
      continue
    }
    const answer = await site?.redirect(asURL(from), renamed(to, ids), status)
    if (answer?.problem === undefined) made++
    else say(`no redirect from ${from}: ${answer.problem}`)
  }
  return made
}

/** The settings an import writes, and only where the site has none: a feed and a time zone of its own stay. */
const SETTINGS = ["feeds", "timeZone", "localeFallback"]
const isUnset = (value: unknown) => value === undefined || value === null || (Array.isArray(value) && !value.length)

async function writeSettings(
  site: Site | undefined,
  { settings }: ArchiveContents,
  ids: ReadonlyMap<string, string>,
  refusals: Refusals,
  say: (line: string) => void,
): Promise<void> {
  const given = SETTINGS.filter((key) => !isUnset(settings[key]))
  const others = Object.keys(settings).filter((key) => !SETTINGS.includes(key) && !isUnset(settings[key]))
  if (others.length) say(`left out: the settings ${others.sort().join(", ")}; set them on the site`)
  if (!given.length) return
  if (!site) return say(`settings: ${given.join(", ")}`)
  const there = await site.settings()
  if (there.problem !== undefined) return refusals.add("not imported", "the settings", there.problem)
  const own = there.body
  const kept = given.filter((key) => !isUnset(own[key]) && !Bun.deepEquals(own[key], settings[key]))
  if (kept.length) say(`kept: the settings ${kept.join(", ")} of the site`)
  const missing = given.filter((key) => isUnset(own[key]))
  if (!missing.length) return
  const change = Object.fromEntries(missing.map((key) => [key, renamed(settings[key], ids)]))
  const answer = await site.saveSettings({ version: own.version, ...change })
  if (answer.problem === undefined) say(`settings: ${missing.join(", ")}`)
  else refusals.add("not imported", `the settings ${missing.join(", ")}`, answer.problem)
}

/** A line for each kind of thing the archive holds and an import does not write. */
function tellLeftOut({ rows, edits, reviews, trashedMedia }: ArchiveContents, say: (line: string) => void): void {
  const left = (count: number, one: string, many: string, why = "") => {
    if (count) say(`left out: ${plural(count, one, many)}${why === "" ? "" : `; ${why}`}`)
  }
  const of = (table: string) => rows.get(table) ?? 0
  left(edits, "edit of an entry that is a file", "edits of entries that are files", "the app has the files")
  left(trashedMedia, "file in the trash", "files in the trash")
  left(reviews, "request for a review", "requests for a review")
  left(of("cms_revisions"), "revision", "revisions", "the history of each entry starts anew")
  left(
    of("cms_audit"),
    "row of the audit log",
    "rows of the audit log",
    "the site logs the import as the user of the token",
  )
  left(of("cms_memberships"), "member", "members", "invite them on the site")
  left(of("cms_invites"), "invite", "invites")
  left(of("cms_domains"), "domain", "domains", "add them on the site")
  left(of("cms_submissions"), "submission", "submissions")
  left(of("cms_comments"), "comment", "comments")
}
