import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { MdNode, MdProps } from "hamur/markdown"
import { documentProblem, placeText } from "../body.ts"
import type { ListedCollection } from "../server/admin/api.ts"
import { MEDIA_ROUTE } from "../server/media-url.ts"
import type { Send } from "./download.ts"
import { plainText } from "./html.ts"
import { createLibrary, shortHash, type Library } from "./library.ts"
import { isLive, outlineOf, type Outline, type Place } from "./outline.ts"
import type { Entry, Site } from "./site.ts"
import { Tally } from "./tally.ts"
import { textBlocks } from "./text.ts"
import { wxrParts, type WxrItem } from "./wxr.ts"

export interface ImportRun {
  /** The bytes of the export, from its start each time. */
  read(): AsyncIterable<Uint8Array>
  /** The collection of each type of WordPress that is imported. */
  types: ReadonlyMap<string, string>
  prefixes: ReadonlyMap<string, string>
  /** Unset in a dry run: then nothing is sent to the site, nor to the old one. */
  site: Site | undefined
  /** Fetches a file of the old site; see `download`. */
  send: Send
  out(line: string): void
  /** The error that ends the import for a problem of the file, and for one of the site. */
  failFile(problem: string): Error
  failSite(problem: string): Error
  now?: Date
}

type Fields = Pick<ListedCollection, "name"> & {
  takes(field: string): boolean
  /** The field the featured image goes to. */
  picture: string | undefined
  /** A moment as the field takes it: in UTC, and for a day alone the one of `local`, the date the old site showed. */
  day(field: string, moment: string, local: string): string
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** What the schema of a collection says of the fields an import writes; a dry run reads none and takes every field. */
function fieldsOf(name: string, schema: Record<string, unknown> = {}): Fields {
  const properties = isRecord(schema.properties) ? schema.properties : {}
  const isClosed = schema.additionalProperties === false
  const field = (key: string) => (Object.hasOwn(properties, key) ? properties[key] : undefined)
  const isPicture = (key: string) => {
    const form = field(key)
    return isRecord(form) && form["x-hamur-cms"] === "media"
  }
  const takes = (key: string) => !isClosed || field(key) !== undefined
  return {
    name,
    takes,
    picture:
      ["image", "cover", ...Object.keys(properties)].find(isPicture) ??
      (field("image") === undefined && takes("image") ? "image" : undefined),
    day(key, moment, local) {
      const form = field(key)
      if (!isRecord(form) || form.format !== "date") return moment
      return /^(?!0000)\d{4}-\d\d-\d\d /.test(local) ? local.slice(0, 10) : moment.slice(0, 10)
    },
  }
}

/** Whether an address is of a file of the library. */
const isFile = (address: unknown): address is string => typeof address === "string" && address.startsWith(MEDIA_ROUTE)

/** Whether `stored` is `written`, whatever file of the library is where `written` has an address of the old site. */
function isSameText(stored: MdNode | undefined, written: MdNode): boolean {
  if (typeof written === "string" || !Array.isArray(stored)) return stored === written
  const [tag, props, ...children] = written
  const [storedTag, own, ...storedChildren] = stored
  if (storedTag !== tag || storedChildren.length !== children.length) return false
  const address = tag === "img" ? "src" : tag === "a" ? "href" : undefined
  const expected =
    address !== undefined && isFile(own[address])
      ? { ...props, [address]: own[address], ...(tag === "img" ? { alt: own.alt! } : {}) }
      : props
  return (
    Bun.deepEquals(own, expected) &&
    children.every((child, index) => isSameText(storedChildren[index], child as MdNode))
  )
}

/** `text` with its control characters, and those that change the direction of a line, written out: a file that is not trusted changes nothing of the terminal. */
export const printable = (text: string): string =>
  text.replace(
    /[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )

const grouped = (count: number) => String(count).replace(/\B(?=(\d{3})+$)/g, " ")
const plural = (count: number, one: string, many: string = `${one}s`) => `${grouped(count)} ${count === 1 ? one : many}`

/** The pages of WordPress are the collection `pages`, its posts `posts`. */
export const TYPES: ReadonlyArray<readonly [string, string]> = [
  ["post", "posts"],
  ["page", "pages"],
]

/**
 * Writes the entries of a WordPress export to a site, one at a time, each by the writes an editor makes. An entry keeps its id from run to run, and
 * so does a file its name: one that is there is passed over, and one a stopped run left half written is finished. Resolves to the exit code.
 */
export async function importWordPress(run: ImportRun): Promise<number> {
  const { types, prefixes, site, send, failSite, now = new Date() } = run
  const say = (line: string) => run.out(printable(line))
  const failFile = (problem: string) => run.failFile(printable(problem))
  const outline = await outlineOf(run.read(), { types, prefixes, now }, failFile)
  const used = new Set([...outline.places.values()].map(({ collection }) => collection))
  const fields = new Map<string, Fields>()
  if (site) {
    const listed = await site.collections()
    const pages = listed.filter(({ type, singleton }) => type === "page" && !singleton)
    for (const name of used) {
      const found = pages.find((collection) => collection.name === name)
      if (!found)
        throw failSite(
          `has no collection of pages named ${JSON.stringify(name)}; it has ${pages.map((one) => one.name).join(", ") || "none"}. Name one with --map`,
        )
      fields.set(name, fieldsOf(name, found.schema))
    }
  } else for (const name of used) fields.set(name, fieldsOf(name))

  const dir = await mkdtemp(join(tmpdir(), "hamur-import-"))
  try {
    const library = createLibrary({
      site,
      send,
      dir,
      host: outline.host,
      left: (url, problem) => say(`left out: ${url} ${problem}`),
    })
    const report = await writeEntries({ ...run, failFile }, outline, library, fields, say)
    tell(outline, library, report, site === undefined, say, types)
    return report.refused || report.unmended || library.counts.left ? 1 : 0
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** What the text and the fields of an entry lose on the way. */
interface Losses {
  shortcodes: Tally
  blocks: Tally
  dropped: Tally
  fields: Tally
  /** Pictures of other sites, which stay there. */
  elsewhere: number
}

const noLosses = (): Losses => ({
  shortcodes: new Tally(),
  blocks: new Tally(),
  dropped: new Tally(),
  fields: new Tally(),
  elsewhere: 0,
})

interface Report extends Losses {
  /** How many of each collection were written, by what became of them. */
  made: Map<string, Tally>
  skipped: number
  /** Entries of an earlier run that got the files they were left without. */
  mended: number
  refused: number
  /** Entries of an earlier run whose files are there and which the site did not take them into. */
  unmended: number
  redirects: number
  /** Live entries whose old address has a query, which no redirect can answer. */
  withQuery: number
  hidden: Tally
  authors: Set<string>
}

async function writeEntries(
  { read, types, site, failFile }: ImportRun,
  outline: Outline,
  library: Library,
  fields: ReadonlyMap<string, Fields>,
  say: (line: string) => void,
): Promise<Report> {
  const report: Report = {
    ...noLosses(),
    made: new Map([...types.values()].map((name) => [name, new Tally()])),
    skipped: 0,
    mended: 0,
    refused: 0,
    unmended: 0,
    redirects: 0,
    withQuery: 0,
    hidden: new Tally(),
    authors: new Set(),
  }
  const mark = shortHash(outline.address, 8)

  /**
   * `nodes` with the pictures of the old site from the library, by `idOf`, and the links to what was imported at its new address. The text
   * `isStored` was written by an earlier run, so its links are the new ones.
   */
  async function moved(
    nodes: readonly MdNode[],
    losses: Losses,
    { idOf = library.idOf, isStored = false }: { idOf?: Library["idOf"]; isStored?: boolean } = {},
  ): Promise<MdNode[]> {
    const out: MdNode[] = []
    for (const node of nodes) {
      if (typeof node === "string") {
        out.push(node)
        continue
      }
      const [tag, props, ...children] = node
      let changed: MdProps = props
      if (tag === "img" && typeof props.src === "string" && !isFile(props.src)) {
        const file = outline.fileOf(props.src, true)
        // A picture that is no attachment of the export has the alternative text its entry gives it, and no other.
        const id = file && (await idOf(file.url, file.alt === "" ? String(props.alt ?? "") : file.alt))
        if (!file) losses.elsewhere++
        else if (id !== undefined)
          changed = { ...props, src: `${MEDIA_ROUTE}${id}`, alt: props.alt === "" ? file.alt : props.alt! }
        else changed = { ...props, src: file.url }
      }
      if (tag === "a" && typeof props.href === "string" && !isFile(props.href)) {
        const to = isStored ? undefined : outline.linkOf(props.href)
        const file = to === undefined ? outline.fileOf(props.href, false) : undefined
        const id = file && (await idOf(file.url, file.alt))
        if (to !== undefined) changed = { ...props, href: to }
        else if (id !== undefined) changed = { ...props, href: `${MEDIA_ROUTE}${id}` }
      }
      out.push([tag, changed, ...(await moved(children as MdNode[], losses, { idOf, isStored }))])
    }
    return out
  }

  /** The fields of an entry but its featured image. */
  function dataOf(
    item: WxrItem,
    { name, takes, day }: Fields,
    { target }: Place,
    title: string,
    losses: Losses,
  ): Record<string, unknown> {
    const date = isLive(target) || !item.dateGMT.startsWith("0000") ? outline.dateOf(item) : undefined
    const given: Record<string, unknown> = {
      title,
      description: plainText(item.excerpt),
      date: date && day("date", date.toISOString(), item.date),
      author: outline.authors.get(item.creator) ?? item.creator,
      categories: item.categories.map(plainText),
      tags: item.tags.map(plainText),
    }
    const data: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(given)) {
      if (value === undefined || value === "" || (Array.isArray(value) && !value.length)) continue
      if (takes(key)) data[key] = value
      else losses.fields.add(`${name} has no field ${key}`, JSON.stringify(title))
    }
    return data
  }

  /** The featured image, in the field it goes to. */
  async function pictureOf(
    item: WxrItem,
    { name, picture }: Fields,
    title: string,
    losses: Losses,
  ): Promise<Record<string, string>> {
    const file = outline.attachments.get(item.thumbnail)
    if (!file) return {}
    if (picture === undefined) {
      losses.fields.add(`${name} has no media field for the featured image`, JSON.stringify(title))
      return {}
    }
    const id = await library.idOf(file.url, file.alt)
    return id === undefined ? {} : { [picture]: id }
  }

  /** The blocks of the text of an entry, or why it has none. */
  function blocksOf(item: WxrItem, title: string, losses: Losses): { blocks: MdNode[] } | { problem: string } {
    if (item.isTooLarge) return { problem: "it is longer than 8 MB" }
    const text = textBlocks(item.content, {
      where: JSON.stringify(title),
      savedBlock: outline.savedBlock,
      gallery: (ids) => outline.gallery(item.id, ids).map(({ url, alt }) => ({ src: url, alt })),
      ...losses,
    })
    if ("problem" in text) return text
    const problem = documentProblem(["root", {}, ...text.blocks], ["body"])
    return problem ? { problem: `${placeText(problem.path)}: ${problem.message}` } : text
  }

  /**
   * An entry an earlier run wrote, while it holds what that run gave it. Resolves to its version when that run stopped before it published the
   * entry or put it in the trash; else the files that were missing then are put in, and it resolves to `undefined`.
   */
  async function finished(
    { entry, status, version }: Entry,
    item: WxrItem,
    place: Place,
    title: string,
    named: string,
  ): Promise<number | undefined> {
    const { collection, target } = place
    const { id, collection: _, path: __, locale: ___, body, ...data } = entry
    const form = fields.get(collection)!
    const losses = noLosses()
    const text = blocksOf(item, title, losses)
    const written = "problem" in text ? undefined : await moved(text.blocks, losses, { idOf: async () => undefined })
    const isOurs =
      written !== undefined &&
      isSameText(body as MdNode | undefined, ["root", {}, ...written]) &&
      Object.entries(dataOf(item, form, place, title, losses)).every(([key, value]) => Bun.deepEquals(data[key], value))
    // Every write after the create raises the version, an ask for a review and its answer too: such a draft is an editor's to publish.
    const isStopped = isOurs && status === "draft" && target.to !== "draft" && version === 1
    if (isStopped) return version
    if (!isOurs || target.to === "trash") return undefined
    const [, , ...children] = body as [string, MdProps, ...MdNode[]]
    const nodes = await moved(children, losses, { isStored: true })
    // Only at the version the import left it at is an empty field one that no editor emptied.
    const isUntouched = version <= (status === "draft" ? 1 : 2)
    const picture =
      isUntouched && form.picture !== undefined && data[form.picture] === undefined
        ? await pictureOf(item, form, title, losses)
        : {}
    const change = {
      ...(Bun.deepEquals(nodes, children) ? {} : { body: ["root", {}, ...nodes] }),
      ...(Object.keys(picture).length ? { data: { ...data, ...picture } } : {}),
    }
    if (!Object.keys(change).length) return undefined
    const answer = await site!.update(collection, String(id), { version, ...change })
    if (answer.problem === undefined) report.mended++
    else {
      report.unmended++
      say(`still without its files: ${named}: ${answer.problem}`)
    }
    return undefined
  }

  async function write(item: WxrItem, place: Place): Promise<void> {
    const { collection, path, target } = place
    const title = plainText(item.title) || "(no title)"
    const named = `${JSON.stringify(title)} (${item.type} ${item.id})`
    const refuse = (problem: string) => {
      report.refused++
      say(`not imported: ${named}: ${problem}`)
    }
    if (!/^\d{1,20}$/.test(item.id)) return refuse("it has no wp:post_id")
    const id = `wp-${mark}-${item.id}`
    const found = await site?.entry(collection, id)
    let version = found && (await finished(found, item, place, title, named))
    if (found && version === undefined) return void report.skipped++
    if (version === undefined) {
      const losses = noLosses()
      const text = blocksOf(item, title, losses)
      if ("problem" in text) return refuse(text.problem)
      const form = fields.get(collection)!
      const data = dataOf(item, form, place, title, losses)
      if (data.author !== undefined) report.authors.add(String(data.author))
      const entry = {
        id,
        path,
        data: { ...data, ...(await pictureOf(item, form, title, losses)) },
        body: ["root", {}, ...(await moved(text.blocks, losses))],
      }
      if (site) {
        let made = await site.create(collection, entry)
        if (made.problem !== undefined && made.status === 409) {
          // An earlier try wrote it, whose answer was lost, or it is in the trash, or another entry has its path.
          const there = await site.entry(collection, id)
          if (there) {
            version = await finished(there, item, place, title, named)
            if (version === undefined) return void report.skipped++
          } else if (made.problem.endsWith("exists already")) return void report.skipped++
          // What visitors never read gives up a path that another entry has.
          else if (!isLive(target)) made = await site.create(collection, { ...entry, path: null })
        }
        if (version === undefined) {
          if (made.problem !== undefined) return refuse(made.problem)
          version = made.body.version
        }
      }
      for (const kind of ["shortcodes", "blocks", "dropped", "fields"] as const) report[kind].addAll(losses[kind])
      report.elsewhere += losses.elsewhere
    }
    if (isLive(target)) {
      const from = outline.oldPath(item.link)
      if (outline.hasQuery(item.link)) report.withQuery++
      // Before the publish: a later run passes over an entry that is published, so one that stopped between the two would leave none.
      else if (from !== undefined && path !== null && from !== path) {
        const answer = await site?.redirect(encodeURI(from), encodeURI(path))
        if (answer?.problem === undefined) report.redirects++
        else say(`no redirect from ${from}: ${answer.problem}`)
      }
    }
    if (site && target.to !== "draft") {
      const isTrash = target.to === "trash"
      const answer = isTrash
        ? await site.trash(collection, id, version!)
        : await site.publish(collection, id, version!, target.at)
      if (answer.problem !== undefined) {
        const now = await site.entry(collection, id)
        const isDone = isTrash ? now === undefined : now !== undefined && now.status !== "draft"
        if (!isDone) {
          report.refused++
          return say(`left as a draft: ${named}: ${answer.problem}`)
        }
      }
      // After the publish, since a save raises the version by which a later run knows a draft no one wrote.
      const resumed = found && !isTrash ? await site.entry(collection, id) : undefined
      if (resumed) await finished(resumed, item, place, title, named)
    }
    if (target.because) report.hidden.add(target.because, JSON.stringify(title))
    report.made.get(collection)!.add(target.to, named)
  }

  for await (const part of wxrParts(read(), failFile)) {
    if (part.type !== "item") continue
    const { item } = part
    if (item.type === "attachment") {
      const file = outline.attachments.get(item.id)
      if (file) await library.idOf(file.url, file.alt)
      continue
    }
    const place = types.has(item.type) ? outline.places.get(item.id) : undefined
    if (place) await write(item, place)
  }
  return report
}

/** Types WordPress keeps its own things in. */
const INTERNAL = /^(?:wp_.*|nav_menu_item|custom_css|customize_changeset|oembed_cache|user_request)$/
const FATES = { published: "published", scheduled: "scheduled", draft: "as drafts", trash: "in the trash" }

/** The report: a line for each thing that was done, changed or left out, and the summary last. */
function tell(
  outline: Outline,
  { counts }: Library,
  report: Report,
  isDry: boolean,
  say: (line: string) => void,
  types: ReadonlyMap<string, string>,
): void {
  for (const [collection, made] of report.made) {
    const parts = Object.entries(FATES).flatMap(([fate, words]) => {
      const count = made.names.get(fate)?.count ?? 0
      return count ? [`${grouped(count)} ${words}`] : []
    })
    if (parts.length) say(`${collection}: ${parts.join(", ")}`)
  }
  for (const [why, { count, first }] of report.hidden.names)
    say(
      `draft, since ${count === 1 ? "it was" : "they were"} ${why}: ${plural(count, "entry", "entries")}, first ${first}`,
    )
  if (counts.left)
    say(
      `media: ${plural(counts.left, "file")} left out; the texts name ${counts.left === 1 ? "it" : "them"} at the old address`,
    )
  if (report.elsewhere) say(`media: ${plural(report.elsewhere, "picture")} of other sites stay at their address`)
  if (report.mended)
    say(`media: ${plural(report.mended, "entry", "entries")} of an earlier run got the files missing then`)
  if (report.redirects) say(`redirects: ${plural(report.redirects, "old address", "old addresses")}`)
  if (report.withQuery)
    say(
      `no redirect: ${plural(report.withQuery, "old address", "old addresses")} with a query, such as ?p=12; a redirect answers a path`,
    )
  if (report.authors.size)
    say(`authors: ${[...report.authors].sort().join(", ")} in the field author; no account is made`)
  for (const [name, { count, first }] of report.shortcodes.names)
    say(`shortcode [${name}]: ${grouped(count)} left as text, first in ${first}`)
  for (const [name, { count, first }] of report.blocks.names)
    say(`block ${name}: ${grouped(count)} left as text, first in ${first}`)
  for (const [name, { count, first }] of report.dropped.names)
    say(`taken out of the text: ${name} (${grouped(count)}), first in ${first}`)
  for (const [name, { count, first }] of report.fields.names)
    say(`left out: ${name}; ${grouped(count)}, first in ${first}`)
  if (outline.comments) say(`left out: ${plural(outline.comments, "comment")}`)
  if (outline.withFields) say(`left out: the custom fields of ${plural(outline.withFields, "entry", "entries")}`)
  for (const [type, count] of outline.others)
    if (type !== "wp_block" && type !== "revision")
      say(
        `left out: ${grouped(count)} of the type ${type}${INTERNAL.test(type) ? "" : `; --map ${type}=<collection> imports them`}`,
      )

  const made = [...new Set(types.values())].map((name) => `${grouped(report.made.get(name)!.total)} ${name}`)
  const skipped = report.skipped + counts.there
  say(
    [
      `${isDry ? "would import" : "imported"} ${[...made, `${grouped(counts.made)} media`].join(", ")}`,
      ...(skipped ? [`skipped ${grouped(skipped)} (exists)`] : []),
      ...(report.refused ? [`${grouped(report.refused)} not imported`] : []),
      ...(report.shortcodes.total ? [`${plural(report.shortcodes.total, "shortcode")} left as text`] : []),
    ].join("; "),
  )
}
