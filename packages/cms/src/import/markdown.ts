import { mkdtemp, readdir, realpath, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, sep } from "node:path"
import { DiagnosticError } from "hamur/kit"
import { parseMarkdown, type MdNode, type MdProps, type MdRoot } from "hamur/markdown"
import { safeUrl } from "../body.ts"
import { isMediaId, MEDIA_ROUTE } from "../server/media-url.ts"
import { decodedPath } from "../server/paths.ts"
import type { Send } from "./download.ts"
import { fieldOf, takesField, withMedia, withProps } from "./fields.ts"
import { shortHash } from "./hash.ts"
import { createLibrary, type Library } from "./library.ts"
import type { Target } from "./outline.ts"
import { plural, printable, Refusals, summaryOf, tellFates } from "./report.ts"
import type { Entry, Site } from "./site.ts"
import { Tally } from "./tally.ts"
import { createDraft, finishDraft, unfinished, type Created } from "./writer.ts"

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

/** The collection of the files that are in no folder. */
const TOP = "pages"
/** The longest file that is read. */
const BYTES_MAX = 8_388_608
/** The longest name of a folder the library takes. */
const FOLDER_MAX = 255
const ORDER = /^\d+\./
const COMMENTS = /^\s*(?:<!--[\s\S]*?-->\s*)+$/

/** The text of an `html` node. */
const htmlOf = ({ text }: MdProps, children: readonly MdNode[]) =>
  typeof text === "string" ? text : children.filter((child) => typeof child === "string").join("")

/** A moment of the frontmatter; a day, or a time without a zone, is in UTC. */
function momentOf(value: unknown): Date | undefined {
  const [, day, time = "00:00", zone = "Z"] =
    /^(\d{4}-\d\d-\d\d)(?:[T ](\d\d:\d\d(?::\d\d(?:\.\d+)?)?) ?(Z|[+-]\d\d:?\d\d)?)?$/i.exec(String(value)) ?? []
  const at = new Date(`${day}T${time}${zone.toUpperCase().replace(/(\d\d):?(\d\d)$/, "$1:$2")}`)
  return day === undefined || Number.isNaN(at.getTime()) ? undefined : at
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
 * the folder the path. An entry has the id its file's path gives it, and a picture the name its bytes give it, so a second run passes over what is there and
 * finishes what a stopped one left. Resolves to the exit code.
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
  elsewhere: number
  comments: number
  /** The addresses of files that are not in the folder. */
  missing: Tally
}

async function writeFiles({ run, root, now, places, schemas, library, refusals, made, say }: Work): Promise<Report> {
  const { site } = run
  const report: Report = { skipped: 0, elsewhere: 0, comments: 0, missing: new Tally() }
  const claimed = new Map<string, string>()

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
    if (real === undefined || !(await stat(real)).isFile()) {
      // A path from the top may be that of a public file of the app.
      if (isPicture && !href.startsWith("/")) report.missing.add("not in the folder", file)
      return undefined
    }
    const folder = ["markdown", ...found!.file.split("/").slice(0, -1)].map((part) => part.trim()).join("/")
    return library.idOfFile(real, { folder: folder.length > FOLDER_MAX ? "markdown" : folder, named: found!.file, alt })
  }

  const bodyOf = (file: string, nodes: readonly MdNode[]): Promise<MdNode[]> =>
    withProps(nodes, async (tag, props, children) => {
      if (tag === "html" && COMMENTS.test(htmlOf(props, children))) {
        report.comments++
        return undefined
      }
      const address = tag === "img" ? props.src : tag === "a" ? props.href : undefined
      if (typeof address !== "string" || address.startsWith(MEDIA_ROUTE)) return props
      if (tag === "img") {
        if (/^(?:https?:)?\/\//i.test(address)) report.elsewhere++
        const id = await localId(file, address, String(props.alt ?? ""), true)
        return id === undefined ? props : { ...props, src: `${MEDIA_ROUTE}${id}` }
      }
      const target = resolved(file, address)
      const place = target ? places.get(target.file) : undefined
      if (place) return { ...props, href: `${encodeURI(place.path)}${target!.rest}` }
      if (!target || !/\.[a-z0-9]{1,8}$/i.test(target.file) || /\.(?:md|html?)$/i.test(target.file)) return props
      const id = await localId(file, address, "", false)
      return id === undefined ? props : { ...props, href: `${MEDIA_ROUTE}${id}` }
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
  async function dataOf(
    file: string,
    schema: unknown,
    { draft, locale: _, ...given }: Record<string, unknown>,
    title: string | undefined,
  ): Promise<Record<string, unknown>> {
    const fields = {
      ...(title !== undefined && fieldOf(schema, "title") !== undefined ? { title } : {}),
      ...given,
      ...(draft !== undefined && fieldOf(schema, "draft") !== undefined ? { draft } : {}),
    }
    if (!takesField(schema, "date")) delete (fields as { date?: unknown }).date
    const bring = async (address: string) => {
      if (isMediaId(address) || !safeUrl(address)) return address
      if (/^https?:/i.test(address)) return library.idOf(address, "")
      const id = await localId(file, address, "", true)
      if (id === undefined && address.startsWith("/")) report.missing.add("not in the folder", file)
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
    const { locale, draft, date } = frontmatter
    if (locale !== undefined && typeof locale !== "string")
      return refuse(`locale must be a string (got ${JSON.stringify(locale)})`)
    const key = JSON.stringify([collection, locale ?? "", path])
    const other = claimed.get(key)
    if (other !== undefined) return refuse(`its path ${path} is that of ${other}`)
    claimed.set(key, file)

    const at = momentOf(date)
    const target: Target =
      draft === true
        ? { to: "draft" }
        : { to: at && at > now ? "scheduled" : "published", ...(at ? { at: at.toISOString() } : {}) }
    const id = `md-${shortHash(file, 16)}`
    const found = await site?.entry(collection, id)
    // Only such a draft may be one a stopped run left, which is worth reading the files of.
    if (found && (found.status !== "draft" || found.version !== 1 || target.to === "draft"))
      return void report.skipped++
    const [, , ...nodes] = ast
    const entry = {
      id,
      path,
      ...(locale === undefined ? {} : { locale }),
      data: await dataOf(file, schemas.get(collection), frontmatter, title),
      body: ["root", {}, ...(await bodyOf(file, nodes as MdNode[]))],
    }
    if (site) {
      const draftOf = (there: Entry) => unfinished(there, entry, target)
      const stopped = found && draftOf(found)
      if (found && stopped === undefined) return void report.skipped++
      const created: Created =
        stopped === undefined ? await createDraft(site, collection, entry, target, draftOf) : { version: stopped }
      if (created.isThere) return void report.skipped++
      if (created.problem !== undefined) return refuse(created.problem)
      if (created.lostPath) say(`draft without a path: ${file}: another entry has ${path}`)
      const problem = await finishDraft(site, collection, id, created.version, target)
      if (problem !== undefined) return refusals.add("left as a draft", file, problem)
    }
    made.get(collection)!.add(target.to, file)
  }

  for (const file of places.keys()) await write(file)
  return report
}
