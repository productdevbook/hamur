import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { isOpen } from "@hamur/content/db"
import { dataProblem, documentProblem, isRoot, placeText } from "../body.ts"
import type { ListedCollection } from "../server/admin/api.ts"
import { FILE_MAX } from "../server/media-type.ts"
import type { AdminMedia } from "../server/media.ts"
import { urlPath } from "../server/paths.ts"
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
import { isLive, type Target } from "./outline.ts"
import {
  closedRedirect,
  grouped,
  plural,
  printable,
  Refusals,
  summaryOf,
  tellFates,
  tellKept,
  tellMended,
} from "./report.ts"
import type { Entry, NewEntry, Site } from "./site.ts"
import { Tally } from "./tally.ts"
import { untar, type ArchiveFile } from "./untar.ts"
import { createDraft, finishDraft, holds, isUnfinished, type Created } from "./writer.ts"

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

/** The files of the archive that `value` names. */
const filesIn = (value: unknown, { media }: ArchiveContents): string[] => [
  ...new Set([...JSON.stringify(value ?? null).matchAll(MEDIA)].map(([, id]) => id!).filter((id) => media.has(id))),
]
const LOST_FILE = "it names a file that is left out"

/**
 * Writes an archive of `hamur cms export` to a site by the writes an editor makes: the collections made in the admin, the files under new ids, the
 * entries that name them, the menus, the redirects and the settings the site lacks. What is there is never written over, so a second run passes over it,
 * finishes what a stopped one left and puts in the files that were refused then. Resolves to the exit code.
 */
export async function importArchive(run: ArchiveRun): Promise<number> {
  const { site, now = new Date() } = run
  const say = (line: string) => run.out(printable(line))
  const failFile = (problem: string) => run.failFile(printable(problem))
  const files = () => untar(run.read(), failFile)
  const contents = await contentsOf(files(), now, failFile)
  const refusals = new Refusals(say)
  const there = site ? await makeCollections(site, contents, run.failSite, say) : []
  tellUnknownReaders(there, contents, say)
  const ofApp = Array.from(contents.read ?? [], ([name, read]) => ({ name, read }))
  const closed = new Set(
    [...there, ...contents.collections, ...ofApp].filter((one) => !isOpen(one)).map(({ name }) => name),
  )
  const dir = await mkdtemp(join(tmpdir(), "hamur-import-"))
  try {
    const media = await bringMedia(site, files(), contents, join(dir, "file"), say)
    const entries = await writeEntries({ site, files, contents, ids: media.ids, refusals, now, say, failFile })
    const menus = await writeMenus(site, contents, media.ids, refusals, say)
    const redirects = await writeRedirects(site, contents, { ids: media.ids, closed }, refusals, say)
    await writeSettings(site, contents, media.ids, refusals, say)

    tellFates(entries.made, say)
    for (const [why, { count, first }] of entries.drafts.names)
      say(
        `draft, since ${count === 1 ? "it was" : "they were"} ${why}: ${plural(count, "entry", "entries")}, first ${first}`,
      )
    tellMended(entries.mended, say)
    tellKept(entries.kept, "archive", say)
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

/** The readers of a collection, the fewest first; a value this version does not know is before them all. */
const READERS = ["policy", "signedIn", "everyone"]

/** Names the collections with entries of which the archive does not say who reads them; one that the policies of the site guard may have no fewer readers. */
function tellUnknownReaders(
  there: readonly ListedCollection[],
  { collections, read, entries }: ArchiveContents,
  say: (line: string) => void,
): void {
  const known = new Set([
    ...collections.map(({ name }) => name),
    ...(read?.keys() ?? []),
    ...there.filter((own) => own.read === "policy").map(({ name }) => name),
  ])
  const names = [...entries.keys()].filter((name) => !known.has(name))
  if (names.length)
    say(
      `who reads ${names.join(", ")} is not in the archive: check that the site does not show ${names.length === 1 ? "it" : "them"} to more readers than the old one`,
    )
}

/**
 * Makes the collections of the archive that the site does not have; fails while nothing is written when one that entries need is missing, or
 * one, also of the app, has more readers on the site than in the archive. Resolves to those that were there.
 */
async function makeCollections(
  site: Site,
  { collections, read: readOfApp, entries }: ArchiveContents,
  failSite: (problem: string) => Error,
  say: (line: string) => void,
): Promise<ListedCollection[]> {
  const listed = await site.collections()
  const there = new Map(listed.map((collection) => [collection.name, collection] as const))
  const archived = new Set(collections.map(({ name }) => name))
  for (const [name, count] of entries)
    if (!there.has(name) && !archived.has(name))
      throw failSite(
        `has no collection named ${JSON.stringify(name)}, of which the archive has ${plural(count, "entry", "entries")}; add it to the content.config.ts of the app`,
      )
  const refuseOpened = ({ name, app, read = "everyone" }: ListedCollection, archivedRead: string) => {
    if (read !== archivedRead && READERS.indexOf(read) >= READERS.indexOf(archivedRead))
      throw failSite(
        `opens the collection ${JSON.stringify(name)} to more readers than the archive: its read is ${JSON.stringify(read)}, that of the archive ${JSON.stringify(archivedRead)}; change it in the ${app ? "content.config.ts of the app" : "admin"} and run the import again`,
      )
  }
  for (const name of entries.keys()) {
    const [own, read] = [there.get(name), readOfApp?.get(name)]
    if (own && read !== undefined) refuseOpened(own, read)
  }
  for (const collection of collections) {
    const own = there.get(collection.name)
    if (!own) continue
    if (own.type !== collection.type || own.singleton !== collection.singleton)
      throw failSite(`has another collection named ${JSON.stringify(collection.name)}, of the type ${own.type}`)
    refuseOpened(own, collection.read)
    if (!Bun.deepEquals(own.schema, collection.schema))
      say(`kept: the collection ${collection.name} of the site, whose fields are others than in the archive`)
  }
  for (const collection of collections.filter(({ name }) => !there.has(name))) {
    const { status, problem } = await site.createCollection(collection)
    if (problem !== undefined && (status !== 409 || collection.read !== "everyone"))
      throw failSite(`refused the collection ${JSON.stringify(collection.name)}: ${problem}`)
  }
  return listed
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
  const placeOf = (folder: string, name: string) => JSON.stringify([folder, name])
  const archived = new Set([...media.values()].map(({ folder, name }) => placeOf(folder, name)))

  async function found({ name, folder, type }: ArchivedFile, bytes: number): Promise<string | undefined> {
    let listed = folders.get(folder)
    if (!listed) folders.set(folder, (listed = await site!.files({ folder })))
    const isSame = (file: AdminMedia) => file.type === type && file.bytes === bytes && !claimed.has(file.id)
    const isNamed = (own: string) =>
      own === name || (own.replace(/-\d+(?=(?:\.[^.]{1,19})?$)/, "") === name && !archived.has(placeOf(folder, own)))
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
    const named = row.folder === "" ? row.name : `${row.folder}/${row.name}`
    if (file.size > FILE_MAX) {
      refused.add("left out", named, "it is larger than 5 GB")
      continue
    }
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
    if ("problem" in made) refused.add("left out", named, made.problem)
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
  /** Entries of an earlier run that got the files they were left without. */
  mended: number
  /** Entries that were there and are not as in the archive. */
  kept: Tally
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
    mended: 0,
    kept: new Tally(),
  }
  const there = new Map<string, Promise<boolean>>()
  const hasFile = (id: string) => {
    let answer = there.get(id)
    if (!answer) there.set(id, (answer = site!.hasFile(id)))
    return answer
  }
  /** The files an entry of the site names as the archive does, which the site has under another id now. */
  async function lacking({ entry }: Entry): Promise<Map<string, string>> {
    const found = new Map<string, string>()
    for (const id of filesIn(entry, contents)) {
      const to = ids.get(id)
      if (to !== undefined && to !== id && !(await hasFile(id))) found.set(id, to)
    }
    return found
  }

  // A site answers this setting only when it links translations; one that does not may drop the link without a word.
  const linking = site && contents.hasTranslations ? await site.settings() : undefined
  const isLinking = linking?.problem !== undefined || linking?.body.localeFallback !== undefined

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
      let isResumed = false
      async function mend(there: Entry): Promise<void> {
        const lost = await lacking(there)
        if (!lost.size) return
        const { id: _, collection: __, path: ___, locale: ____, body, ...data } = renamed(there.entry, lost)
        const change = { version: there.version, data, ...(body === null || body === undefined ? {} : { body }) }
        const answer = await site!.update(collection, id, change)
        if (answer.problem === undefined) report.mended++
        else refusals.add("still without its files", named, answer.problem)
      }
      /** The version of the draft a stopped run left; else the entry gets the files it lacks. */
      const resume = async (there: Entry): Promise<number | undefined> => {
        const { path, locale: its } = there.entry
        const isPlaced = (its ?? "") === locale && ((path ?? null) === entry.path || (!path && !isLive(target)))
        const same = isPlaced && holds({ entry: renamed(there.entry, await lacking(there)) }, entry)
        if (same && isUnfinished(there, target)) {
          isResumed = true
          return there.version
        }
        if (!same) report.kept.add("", named)
        await mend(there)
        return undefined
      }
      let created: Created
      if (source === null) created = await createDraft(site, collection, entry, target, resume)
      else {
        created = isLinking
          ? await createDraft(site, collection, { ...entry, translationOf: source }, target, resume)
          : { problem: "the site links no translations" }
        if (created.problem !== undefined) {
          const { problem } = created
          created = await createDraft(site, collection, entry, target, resume)
          if (created.version !== undefined) say(`no translation of ${source} any more: ${named}: ${problem}`)
        }
      }
      if (created.isThere) return void report.skipped++
      if (created.problem !== undefined) return refuse(created.problem)
      if (created.lostPath) say(`without its path: ${named}: another entry has ${entry.path}`)
      const left = await finishDraft(site, collection, id, created.version, target)
      if (left !== undefined) return refusals.add("left as a draft", named, left)
      // After the publish, since a save raises the version by which a later run knows a draft no one wrote.
      const resumed = isResumed && target.to !== "trash" ? await site.entry(collection, id) : undefined
      if (resumed) await mend(resumed)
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
  contents: ArchiveContents,
  ids: ReadonlyMap<string, string>,
  refusals: Refusals,
  say: (line: string) => void,
): Promise<number> {
  let made = 0
  for (const { name, items } of contents.menus) {
    // No import changes a menu that is there, so one that lacks a file waits for the run that has it.
    if (site && filesIn(items, contents).some((id) => !ids.has(id))) {
      refusals.add("not imported", `the menu ${name}`, LOST_FILE)
      continue
    }
    const answer = await site?.createMenu({ name, items: renamed(items, ids) })
    if (answer?.problem === undefined) made++
    else if (answer.status === 409) say(`kept: the menu ${name} of the site`)
    else refusals.add("not imported", `the menu ${name}`, answer.problem)
  }
  return made
}

async function writeRedirects(
  site: Site | undefined,
  contents: ArchiveContents,
  { ids, closed }: { ids: ReadonlyMap<string, string>; closed: ReadonlySet<string> },
  refusals: Refusals,
  say: (line: string) => void,
): Promise<number> {
  let made = 0
  for (const { from, to: path, entry, collection, status } of contents.redirects) {
    // It would become a plain redirect, which the site answers to everyone.
    if (collection !== undefined && closed.has(collection)) {
      say(closedRedirect(from, collection))
      continue
    }
    const to = path === undefined || !entry ? path : ((await site?.pageOf(entry.collection, entry.id)) ?? path)
    if (to === undefined) {
      say(`no redirect from ${from}: the entry it leads to is not public`)
      continue
    }
    if (site && filesIn(to, contents).some((id) => !ids.has(id))) {
      refusals.add("not imported", `the redirect from ${from}`, LOST_FILE)
      continue
    }
    const answer = await site?.redirect(urlPath(from), renamed(to, ids), status)
    if (answer?.problem === undefined) made++
    else if (answer.status === undefined || answer.status === 409) say(`no redirect from ${from}: ${answer.problem}`)
    else refusals.add("not imported", `the redirect from ${from}`, answer.problem)
  }
  return made
}

/** The settings an import writes, and only where the site has none: a feed and a time zone of its own stay. */
const SETTINGS = ["feeds", "timeZone", "localeFallback"]
const isEmpty = (value: unknown) => value === undefined || value === null || (Array.isArray(value) && !value.length)
/** `localeFallback` is answered as `false` by a site that never chose. */
const isUnset = (value: unknown) => value === false || isEmpty(value)

async function writeSettings(
  site: Site | undefined,
  { settings }: ArchiveContents,
  ids: ReadonlyMap<string, string>,
  refusals: Refusals,
  say: (line: string) => void,
): Promise<void> {
  const given = SETTINGS.filter((key) => !isUnset(settings[key]))
  const others = Object.keys(settings).filter((key) => !SETTINGS.includes(key) && !isEmpty(settings[key]))
  if (others.length) say(`left out: the settings ${others.sort().join(", ")}; set them on the site`)
  if (!given.length) return
  if (!site) return say(`settings: ${given.join(", ")}`)
  const there = await site.settings()
  if (there.problem !== undefined) return refusals.add("not imported", "the settings", there.problem)
  const own = there.body
  const kept = given.filter((key) => !isUnset(own[key]) && !Bun.deepEquals(own[key], settings[key]))
  if (kept.length) say(`kept: the settings ${kept.join(", ")} of the site`)
  let { version } = own
  const saved: string[] = []
  // One at a time, so one the site does not take costs no other.
  for (const key of given.filter((name) => isUnset(own[name]))) {
    if (key === "localeFallback" && own[key] === undefined) {
      say("left out: the setting localeFallback, which needs @hamur/i18n in the app")
      continue
    }
    const answer = await site.saveSettings({ version, [key]: renamed(settings[key], ids) })
    if (answer.problem !== undefined) refusals.add("not imported", `the setting ${key}`, answer.problem)
    else {
      version = answer.body.version
      saved.push(key)
    }
  }
  if (saved.length) say(`settings: ${saved.join(", ")}`)
}

/** A line for each kind of thing the archive holds and an import does not write. */
function tellLeftOut(
  { rows, edits, reviews, dates, trashedMedia, outdated }: ArchiveContents,
  say: (line: string) => void,
): void {
  const left = (count: number, one: string, many: string, why = "") => {
    if (count) say(`left out: ${plural(count, one, many)}${why === "" ? "" : `; ${why}`}`)
  }
  const of = (table: string) => rows.get(table) ?? 0
  left(edits, "edit of an entry that is a file", "edits of entries that are files", "the app has the files")
  left(trashedMedia, "file in the trash", "files in the trash")
  left(reviews, "request for a review", "requests for a review")
  left(dates, "publish date of an entry that is not public", "publish dates of entries that are not public")
  for (const { count, first } of outdated.names.values())
    say(`out of date: ${plural(count, "translation")}, which the site does not mark, first ${first}`)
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
