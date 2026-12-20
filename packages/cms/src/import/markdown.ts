import { mkdtemp, readdir, realpath, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, sep } from "node:path"
import { DiagnosticError } from "hamur/kit"
import { parseMarkdown, type MdNode, type MdProps, type MdRoot } from "hamur/markdown"
import { isComponent, safeUrl } from "../body.ts"
import { isMediaId, MEDIA_ROUTE } from "../server/media-url.ts"
import { decodedPath, urlPath } from "../server/paths.ts"
import type { Send } from "./download.ts"
import { fieldOf, takesField, withMedia, withProps } from "./fields.ts"
import { shortHash } from "./hash.ts"
import { createLibrary, type Library } from "./library.ts"
import type { Target } from "./outline.ts"
import { plural, printable, Refusals, summaryOf, tellFates, tellKept, tellMended } from "./report.ts"
import type { Entry, Site } from "./site.ts"
import { Tally } from "./tally.ts"
import { createDraft, finishDraft, holds, isUnfinished } from "./writer.ts"

export interface MarkdownRun {
  /** The folder that is read. */
  dir: string
  /** The collection of every file; without it the first folder of a file names its collection. */
  collection: string | undefined
  /** The collection of each first folder that does not have its name. */
  folders: ReadonlyMap<string, string>
  /** What the paths of a collection start with, without a slash at the end. */
  prefixes: ReadonlyMap<string, string>
  /** Unset in a dry run: then nothing is sent to the site, and no file is fetched. */
  site: Site | undefined
  /** Fetches a file a media field names by its URL; see `download`. */
  send: Send
  out(line: string): void
  /** The error that ends the import for a problem of the folder, and for one of the site. */
  failFile(problem: string): Error
  failSite(problem: string): Error
  now?: Date
}

/** Stands for any file of the library where two texts are compared. */
const ANY_FILE = `${MEDIA_ROUTE}x`
/** The collection of the files that are in no folder. */
const TOP = "pages"
/** The longest file that is read. */
const BYTES_MAX = 8_388_608
/** The longest name of a folder the library takes. */
const FOLDER_MAX = 255
const ORDER = /^\d+\./

/** Whether `html` is comments and nothing else. */
function isComments(html: string): boolean {
  for (let at = 0, count = 0; ; count++) {
    const start = html.indexOf("<!--", at)
    if (html.slice(at, start < 0 ? undefined : start).trim() !== "") return false
    if (start < 0) return count > 0
    const end = html.indexOf("-->", start + 4)
    if (end < 0) return false
    at = end + 3
  }
}

/** The text of an `html` node. */
const htmlOf = ({ text }: MdProps, children: readonly MdNode[]) =>
  typeof text === "string" ? text : children.filter((child) => typeof child === "string").join("")

/** The address a picture or a link names. */
function addressOf(tag: string, { src, href }: MdProps): string | undefined {
  const address = tag === "img" ? src : tag === "a" ? href : undefined
  return typeof address === "string" ? address : undefined
}

/** The blocks of a stored document. */
const childrenOf = (body: unknown): MdNode[] => (Array.isArray(body) ? (body.slice(2) as MdNode[]) : [])

/** A moment of the frontmatter; a day, or a time without a zone, is in UTC. */
function momentOf(value: unknown): Date | undefined {
  const [, day, time = "00:00", zone = "Z"] =
    /^(\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d(?::\d\d(?:\.\d+)?)?) ?(Z|[+-]\d\d:?\d\d)?)?$/i.exec(
      typeof value === "string" ? value : "",
    ) ?? []
  const date = new Date(`${day}T00:00Z`)
  // `Date` takes February 30 for March 1.
  if (day === undefined || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) return undefined
  const at = new Date(`${day}T${time}${zone.toUpperCase().replace(/(\d\d):?(\d\d)$/, "$1:$2")}`)
  return Number.isNaN(at.getTime()) ? undefined : at
}

/** Where `href`, written in the file `from`, leads below the folder: `null` outside it, `undefined` for one that names no file, such as a URL. */
function resolved(from: string, href: string): { file: string; rest: string } | null | undefined {
  const [, path, rest] = /^([^?#]*)(.*)$/s.exec(href)!
  if (!path || /^(?:[a-z][a-z\d+.-]*:|[/\\]{2})/i.test(path)) return undefined
  const parts = path.startsWith("/") ? [] : from.split("/").slice(0, -1)
  for (const part of decodedPath(path).split("/")) {
    if (part === "..") {
      if (!parts.length) return null
      parts.pop()
    } else if (part !== "" && part !== ".") parts.push(part)
  }
  return { file: parts.join("/"), rest: rest! }
}

/** The `.md` files below `dir`, by name, but those of hidden folders, and the links of the file system, which are not followed. */
async function markdownFiles(dir: string): Promise<{ files: string[]; links: string[] }> {
  const files: string[] = []
  const links: string[] = []
  const walk = async (folder: string): Promise<void> => {
    const items = await readdir(join(dir, folder), { withFileTypes: true })
    for (const item of items.sort((one, two) => (one.name < two.name ? -1 : 1))) {
      if (item.name.startsWith(".") || item.name === "node_modules") continue
      const name = folder === "" ? item.name : `${folder}/${item.name}`
      if (item.isSymbolicLink()) links.push(name)
      else if (item.isDirectory()) await walk(name)
      else if (item.isFile() && /\.md$/i.test(name)) files.push(name)
    }
  }
  await walk("")
  return { files, links }
}

/**
 * Writes the Markdown files of a folder to a site, one at a time, each by the writes an editor makes: its frontmatter is the fields, its path in
 * the folder the path. An entry has the id its collection, its locale, its path and its file's path in the folder give it, wherever the folder is,
 * and a picture the name its bytes give it, so a second run passes over what is there, finishes what a stopped one left and puts in the files that
 * were refused then. Resolves to the exit code.
 */
export async function importMarkdown(run: MarkdownRun): Promise<number> {
  const { site, send, failFile, failSite, folders, prefixes, now = new Date() } = run
  const say = (line: string) => run.out(printable(line))
  const root = await realpath(run.dir)
  const { files, links } = await markdownFiles(root)
  if (!files.length) throw failFile("holds no .md file")

  /** The collection and the path of a file: a number that orders it and an `index` at the end are no part of the path. */
  const placeOf = (file: string): { collection: string; path: string } => {
    const segments = file.replace(/\.md$/i, "").split("/")
    const isNamed = run.collection === undefined && segments.length > 1
    const parts = segments.map((segment) => segment.replace(ORDER, ""))
    const collection = run.collection ?? (isNamed ? (folders.get(segments[0]!) ?? parts[0]!) : TOP)
    if (parts.at(-1) === "index") parts.pop()
    const prefix = prefixes.get(collection)
    const below = prefix !== undefined && isNamed ? parts.slice(1) : parts
    return { collection, path: `${prefix ?? ""}${below.map((part) => `/${part}`).join("")}` || "/" }
  }
  const places = new Map(files.map((file) => [file, placeOf(file)] as const))
  const made = new Map([...places.values()].map(({ collection }) => [collection, new Tally()] as const))

  const schemas = new Map<string, unknown>()
  if (site) {
    const pages = (await site.collections()).filter(({ type, singleton }) => type === "page" && !singleton)
    for (const name of made.keys()) {
      const found = pages.find((collection) => collection.name === name)
      if (!found)
        throw failSite(
          `has no collection of pages named ${JSON.stringify(name)}; it has ${pages.map((one) => one.name).join(", ") || "none"}. Name one for every file with --collection, or for a folder with --map`,
        )
      schemas.set(name, found.schema)
    }
  }

  const dir = await mkdtemp(join(tmpdir(), "hamur-import-"))
  try {
    const library = createLibrary({
      site,
      send,
      dir,
      folderOf: ({ host }) => `markdown/${host}`,
      left: (address, problem) => say(`left out: ${address} ${problem}`),
    })
    const refusals = new Refusals(say)
    const report = await writeFiles({ run, root, now, places, schemas, library, refusals, made, say })
    tellFates(made, say)
    if (report.elsewhere) say(`media: ${plural(report.elsewhere, "picture")} of other sites stay at their address`)
    for (const [what, { count, first }] of report.missing.names)
      say(`${what}: ${plural(count, "address", "addresses")} left as written, first in ${first}`)
    tellMended(report.mended, say)
    tellKept(report.kept, "folder", say)
    if (report.comments) say(`taken out of the text: ${plural(report.comments, "comment")}`)
    if (links.length)
      say(`left out: ${plural(links.length, "link")} of the file system, first ${links[0]}; none is followed`)
    refusals.tell()
    say(
      summaryOf({
        isDry: site === undefined,
        collections: made,
        media: library.counts.made,
        skipped: report.skipped + library.counts.there,
        refused: refusals.count,
      }),
    )
    return refusals.count || library.counts.left || report.missing.total ? 1 : 0
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

interface Work {
  run: MarkdownRun
  /** The folder, with no link in its path. */
  root: string
  now: Date
  places: ReadonlyMap<string, { collection: string; path: string }>
  schemas: ReadonlyMap<string, unknown>
  library: Library
  refusals: Refusals
  made: ReadonlyMap<string, Tally>
  say(line: string): void
}

interface Report {
  skipped: number
  /** Entries of an earlier run that got the files they were left without. */
  mended: number
  /** Entries that were there and say something else than their file. */
  kept: Tally
  elsewhere: number
  comments: number
  /** The addresses of files that are not in the folder. */
  missing: Tally
}

async function writeFiles({ run, root, now, places, schemas, library, refusals, made, say }: Work): Promise<Report> {
  const { site } = run
  const report: Report = {
    skipped: 0,
    mended: 0,
    kept: new Tally(),
    elsewhere: 0,
    comments: 0,
    missing: new Tally(),
  }
  /** How many files the library did not take, or a field names that are nowhere. */
  let lost = 0
  const claimed = new Map<string, string>()

  /** Whether `text`, a prop of a component, is an address only the folder has: no schema says that it names a file, so none is brought. */
  async function isLocal(file: string, text: string): Promise<boolean> {
    if (/^\.{1,2}\//.test(text)) return true
    const found = /\.[a-z0-9]{1,8}$/i.test(text) && !text.startsWith("/") ? resolved(file, text) : undefined
    return found ? (await realpath(join(root, found.file)).catch(() => undefined)) !== undefined : false
  }

  /** The id in the library of the file `href` names in `file`; `undefined` for one that is not in the folder. */
  async function localId(file: string, href: string, alt: string, isPicture: boolean): Promise<string | undefined> {
    const found = resolved(file, href)
    if (found === undefined) return undefined
    const path = found && join(root, found.file)
    const real = path === null ? undefined : await realpath(path).catch(() => undefined)
    if (path === null || (real !== undefined && !real.startsWith(root + sep))) {
      report.missing.add("outside the folder", file)
      return undefined
    }
    // A file system may spell a name with other letter cases or accents than the text does.
    const spelled = (name: string) => name.normalize().toLowerCase()
    if (real !== undefined && spelled(real) !== spelled(path)) {
      report.missing.add("behind a link of the file system", file)
      return undefined
    }
    if (real === undefined || !(await stat(real)).isFile()) {
      // A path from the top may be that of a public file of the app.
      if (isPicture && !href.startsWith("/")) report.missing.add("not in the folder", file)
      return undefined
    }
    const folder = ["markdown", ...found!.file.split("/").slice(0, -1)].map((part) => part.trim()).join("/")
    const place = { folder: folder.length > FOLDER_MAX ? "markdown" : folder, named: found!.file, alt }
    const id = await library.idOfFile(real, place)
    if (id === undefined) lost++
    return id
  }

  /** `nodes` with the files from the library and the links to other files as those to their entries; for the text of an entry `only` the addresses its file has. */
  const bodyOf = (file: string, nodes: readonly MdNode[], only?: ReadonlySet<string>): Promise<MdNode[]> =>
    withProps(nodes, async (tag, props, children) => {
      if (tag === "html") {
        if (!isComments(htmlOf(props, children))) return props
        report.comments++
        return undefined
      }
      if (isComponent(tag)) {
        for (const value of Object.values(props))
          if (typeof value === "string" && (await isLocal(file, value))) report.missing.add("in a component", file)
        return props
      }
      const address = addressOf(tag, props)
      if (address === undefined || address.startsWith(MEDIA_ROUTE) || only?.has(address) === false) return props
      if (tag === "img") {
        if (!only && /^(?:https?:)?\/\//i.test(address)) report.elsewhere++
        const id = await localId(file, address, String(props.alt ?? ""), true)
        return id === undefined ? props : { ...props, src: `${MEDIA_ROUTE}${id}` }
      }
      const link = linkOf(file, address)
      if (link !== undefined) return { ...props, href: link }
      if (resolved(file, address) === null) {
        report.missing.add("outside the folder", file)
        return props
      }
      const id = isFileLink(file, address) ? await localId(file, address, "", false) : undefined
      return id === undefined ? props : { ...props, href: `${MEDIA_ROUTE}${id}` }
    })

  /** The address of the entry of the file that `href` names in `file`. */
  function linkOf(file: string, href: string): string | undefined {
    const target = resolved(file, href)
    const place = target ? places.get(target.file) : undefined
    return place && `${urlPath(place.path)}${target!.rest}`
  }
  const isFileLink = (file: string, href: string) => {
    const name = resolved(file, href)?.file ?? ""
    return /\.[a-z0-9]{1,8}$/i.test(name) && !/\.(?:md|html?)$/i.test(name)
  }

  /** `nodes` as both the text of a file and that of its entry are, whichever files the library has. */
  const alike = (file: string, nodes: readonly MdNode[]): Promise<MdNode[]> =>
    withProps(nodes, async (tag, props, children) => {
      if (tag === "html" && isComments(htmlOf(props, children))) return undefined
      if (tag === "img" && typeof props.src === "string")
        return resolved(file, props.src) === undefined ? props : { ...props, src: ANY_FILE }
      if (tag !== "a" || typeof props.href !== "string") return props
      const href = linkOf(file, props.href) ?? props.href
      return { ...props, href: href.startsWith(MEDIA_ROUTE) || isFileLink(file, href) ? ANY_FILE : href }
    })

  async function parse(file: string) {
    const source = Bun.file(join(root, file))
    if (source.size > BYTES_MAX) return { problem: "it is longer than 8 MB" }
    let text: string
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(await source.bytes())
    } catch {
      return { problem: "it is no UTF-8 text" }
    }
    try {
      const { ast, frontmatter, title } = await parseMarkdown(text, {
        html: true,
        underline: false,
        latexMath: false,
        highlight: false,
      })
      return JSON.parse(JSON.stringify({ ast, frontmatter, title })) as {
        ast: MdRoot
        frontmatter: Record<string, unknown>
        title?: string
        problem?: undefined
      }
    } catch (error) {
      if (!(error instanceof DiagnosticError)) throw error
      const text = error.text.replace(/^Markdown: /, "")
      return { problem: error.at === undefined ? text : `${error.at}: ${text}` }
    }
  }

  /** The fields of an entry: the frontmatter, but for what says how the entry is published. */
  function fieldsOf(
    schema: unknown,
    { draft, locale: _, ...given }: Record<string, unknown>,
    title: string | undefined,
  ): Record<string, unknown> {
    const fields: Record<string, unknown> = {
      ...(title !== undefined && fieldOf(schema, "title") !== undefined ? { title } : {}),
      ...given,
      ...(draft !== undefined && fieldOf(schema, "draft") !== undefined ? { draft } : {}),
    }
    if (!takesField(schema, "date")) delete fields.date
    return fields
  }

  /** `fields` with the files of the media fields from the library. */
  async function dataOf(
    file: string,
    schema: unknown,
    fields: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    const bring = async (address: string) => {
      const isOwn: boolean = isMediaId(address) || !safeUrl(address)
      if (isOwn) return address
      const isURL = /^https?:/i.test(address)
      const id = isURL ? await library.idOf(address, "") : await localId(file, address, "", true)
      if (id === undefined && address.startsWith("/")) report.missing.add("not in the folder", file)
      if (id === undefined) lost++
      return id
    }
    return (await withMedia(schema, fields, bring)) as Record<string, unknown>
  }

  async function write(file: string): Promise<void> {
    const { collection, path } = places.get(file)!
    const refuse = (problem: string) => refusals.add("not imported", file, problem)
    const parsed = await parse(file)
    if (parsed.problem !== undefined) return refuse(parsed.problem)
    const { ast, frontmatter, title } = parsed
    const { locale, draft } = frontmatter
    const date = frontmatter.date ?? undefined
    if (locale !== undefined && typeof locale !== "string")
      return refuse(`locale must be a string (got ${JSON.stringify(locale)})`)
    const key = JSON.stringify([collection, locale ?? "", path])
    const other = claimed.get(key)
    if (other !== undefined) return refuse(`its path ${path} is that of ${other}`)
    claimed.set(key, file)

    const at = momentOf(date)
    const isUnread = draft !== true && date !== undefined && at === undefined
    const target: Target =
      draft === true || isUnread
        ? { to: "draft" }
        : { to: at && at > now ? "scheduled" : "published", ...(at ? { at: at.toISOString() } : {}) }
    const id = `md-${shortHash(JSON.stringify([collection, locale ?? "", path, file]), 16)}`
    const schema = schemas.get(collection)
    const fields = fieldsOf(schema, frontmatter, title)
    const nodes = ast.slice(2) as MdNode[]

    /** Whether an entry says what the file does, but for the files of the library. */
    async function isSame({ entry }: Entry): Promise<boolean> {
      const bare = (data: Record<string, unknown>) => withMedia(schema, data, async () => undefined)
      const [mine, its] = [await bare(fields), await bare(entry)]
      // Twice, since the first time makes the links of the file those of an entry.
      const written = await alike(file, await alike(file, nodes))
      return holds(
        { entry: { ...(its as Record<string, unknown>), body: await alike(file, childrenOf(entry.body)) } },
        { data: mine as Record<string, unknown>, body: written },
      )
    }

    /** Puts the files an earlier run could not bring into its entry, once all are there: in the text where it names them still, in the fields while nobody saved it since. */
    async function mend({ entry, status, version }: Entry, same: boolean): Promise<void> {
      const { id: _, collection: __, path: ___, locale: ____, body, ...data } = entry
      const before = lost
      const children = childrenOf(body)
      const addresses = new Set<string>()
      await withProps(nodes, async (tag, props) => {
        const address = addressOf(tag, props)
        if (address !== undefined) addresses.add(address)
        return props
      })
      const moved = await bodyOf(file, children, addresses)
      const marked = async (given: Record<string, unknown>) =>
        (await withMedia(schema, given, async () => "x")) as Record<string, unknown>
      const isUntouched = same && version <= (status === "draft" ? 1 : 2)
      const [its, mine] = [await marked(data), await marked(fields)]
      const short = Object.entries(fields).filter(([key]) => isUntouched && !Bun.deepEquals(its[key], mine[key]))
      const full = short.length ? await dataOf(file, schema, Object.fromEntries(short)) : undefined
      if (lost > before) return
      const change = {
        ...(Bun.deepEquals(moved, children) ? {} : { body: ["root", {}, ...moved] }),
        ...(full === undefined ? {} : { data: { ...data, ...full } }),
      }
      if (!Object.keys(change).length) return
      const answer = await site!.update(collection, id, { version, ...change })
      if (answer.problem === undefined) report.mended++
      else refusals.add("still without its files", file, answer.problem)
    }

    let isResumed = false
    /** The version of the draft a stopped run left; else the entry gets the files it lacks. */
    async function resume(there: Entry): Promise<number | undefined> {
      const same = await isSame(there)
      if (same && isUnfinished(there, target)) {
        isResumed = true
        return there.version
      }
      if (!same) report.kept.add("", file)
      await mend(there, same)
      return undefined
    }

    const found = await site?.entry(collection, id)
    let version = found && (await resume(found))
    if (found && version === undefined) return void report.skipped++
    if (version === undefined) {
      const entry = {
        id,
        path,
        ...(locale === undefined ? {} : { locale }),
        data: await dataOf(file, schema, fields),
        body: ["root", {}, ...(await bodyOf(file, nodes))],
      }
      const created = site && (await createDraft(site, collection, entry, target, resume))
      if (created?.isThere) return void report.skipped++
      if (created?.problem !== undefined) return refuse(created.problem)
      if (created?.lostPath) say(`draft without a path: ${file}: another entry has ${path}`)
      version = created?.version
    }
    if (site) {
      const problem = await finishDraft(site, collection, id, version!, target)
      if (problem !== undefined) return refusals.add("left as a draft", file, problem)
      // After the publish, since a save raises the version by which a later run knows a draft no one wrote.
      const resumed = isResumed ? await site.entry(collection, id) : undefined
      if (resumed) await mend(resumed, true)
    }
    if (isUnread) say(`draft, since its date ${JSON.stringify(date)} cannot be read: ${file}`)
    made.get(collection)!.add(target.to, file)
  }

  for (const file of places.keys()) await write(file)
  return report
}
