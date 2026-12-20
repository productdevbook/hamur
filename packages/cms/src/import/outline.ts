import { decodedPath, withoutSlash } from "../server/paths.ts"
import { wxrParts, type WxrItem } from "./wxr.ts"

/** Where an entry of the export goes. */
export interface Place {
  collection: string
  /** Its path on the new site; `null` for a draft that was never given an address. */
  path: string | null
  target: Target
}

export interface Target {
  to: "published" | "scheduled" | "draft" | "trash"
  /** When it is or was published. */
  at?: string
  /** When visitors no longer read it. */
  until?: string
  /** Why what had an address for some is a draft here. */
  because?: "private" | "protected by a password"
}

export interface Attachment {
  id: string
  url: string
  alt: string
  parent: string
}

export interface OutlineOptions {
  /** The collection of each type of WordPress that is imported. */
  types: ReadonlyMap<string, string>
  /** What the paths of a collection start with, without a slash at the end. */
  prefixes: ReadonlyMap<string, string>
  now: Date
}

/** What the first reading of an export keeps, so each entry can name any other by its new address when it is written. */
export interface Outline {
  /** The host and path of the site, which names it in the ids of its entries. */
  address: string
  host: string
  authors: ReadonlyMap<string, string>
  places: ReadonlyMap<string, Place>
  attachments: ReadonlyMap<string, Attachment>
  /** The pictures a gallery shows: those of `ids`, or those attached to the entry `id`, in the order of the file. */
  gallery(id: string, ids: readonly string[] | undefined): Attachment[]
  savedBlock(id: string): string | undefined
  /** How many items of each type are not imported, and the entries with comments or fields of their own. */
  others: ReadonlyMap<string, number>
  comments: number
  withFields: number
  dateOf(item: Pick<WxrItem, "date" | "dateGMT">): Date | undefined
  /** The path the old site answered an entry at, decoded; `undefined` for an address with a query or of another site. */
  oldPath(link: string): string | undefined
  /** Whether an entry had an address on the old site that no redirect can answer, such as `?p=12`. */
  hasQuery(link: string): boolean
  /** The new address of a link to the old site, or `undefined` for one that stays as it is. */
  linkOf(href: string): string | undefined
  /** The file a picture or a link names: the attachment it is a size of, or the address itself on the old site; `undefined` elsewhere. */
  fileOf(src: string, isPicture: boolean): { url: string; alt: string } | undefined
}

type Kept = Omit<WxrItem, "title" | "content" | "excerpt">

/** The characters of all saved blocks together, which are kept while the file is read. */
const SAVED_MAX = 16_777_216
/** How many pages one is below. */
const PARENTS_MAX = 32

const stamp = (text: string): number | undefined => {
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(text) || text.startsWith("0000")) return undefined
  const time = Date.parse(`${text.replace(" ", "T")}Z`)
  return Number.isNaN(time) ? undefined : time
}

/** A slug as a path has it: decoded, with nothing a path reads as another part. */
const slugOf = ({ slug, status }: Pick<WxrItem, "slug" | "status">): string =>
  decodedPath(status === "trash" ? slug.replace(/__trashed(?:-\d+)?$/, "") : slug)
    .replace(/[/\\?#\x00-\x1f\x7f]+/g, "-")
    .replace(/^\.+$/, "")

const hostOf = ({ hostname }: URL) => hostname.replace(/^www\./, "")
const pathKey = ({ pathname }: URL) => decodedPath(withoutSlash(pathname))
/** `/photo-scaled.jpg`, `/photo-rotated.jpg` and `/photo-e1714557600000.jpg` as `/photo.jpg`, which WordPress made them of. */
const uneditedOf = (path: string) => path.replace(/(?:-scaled|-rotated|-e\d{10,15}){1,4}(?=\.[a-z0-9]{1,8}$)/i, "")
/** `path`, then what it is a size or an edit of, one ending less each time: `/photo-e1714557600000-300x200.jpg`, `/photo-e1714557600000.jpg`, `/photo.jpg`. */
function* originalsOf(path: string): Generator<string> {
  for (let [now, count] = [path, 0]; count < 5; count++) {
    yield now
    const next = now.replace(/(?:-\d{1,5}x\d{1,5}|-scaled|-rotated|-e\d{10,15})(?=\.[a-z0-9]{1,8}$)/i, "")
    if (next === now) return
    now = next
  }
}
/** What a browser shows as a picture, by the name of the file. */
const PICTURE = /\.(?:jpe?g|png|gif|webp|avif|bmp|svg|heic|tiff?)$/i

/** The address the image service of Jetpack fetches a picture from, or the URL itself. */
function ownOf(url: URL): URL {
  if (!/^i\d\.wp\.com$/.test(url.hostname)) return url
  return URL.parse(`https:/${url.pathname}`) ?? url
}

/** Reads the export once and works out where each of its entries goes. */
export async function outlineOf(
  chunks: AsyncIterable<Uint8Array>,
  { types, prefixes, now }: OutlineOptions,
  fail: (problem: string) => Error,
): Promise<Outline> {
  const records = new Map<string, Kept>()
  const authors = new Map<string, string>()
  const attachments = new Map<string, Attachment>()
  const attached = new Map<string, Attachment[]>()
  const saved = new Map<string, string>()
  const others = new Map<string, number>()
  const offsets: Array<[local: number, offset: number]> = []
  let urls: URL[] = []
  let [comments, withFields, savedLeft] = [0, 0, SAVED_MAX]

  for await (const part of wxrParts(chunks, fail)) {
    if (part.type === "site") {
      urls = part.urls
        .map((url) => URL.parse(url))
        .filter((url) => url !== null && /^https?:$/.test(url.protocol)) as URL[]
      continue
    }
    if (part.type === "author") {
      authors.set(part.login, part.name.trim() || part.login)
      continue
    }
    const { content, excerpt: _, title: __, ...item } = part.item
    const [local, utc] = [stamp(item.date), stamp(item.dateGMT)]
    if (local !== undefined && utc !== undefined) offsets.push([local, local - utc])
    if (item.type === "attachment" && item.status !== "trash") {
      const { id, alt, parent } = item
      const file = { id, url: item.attachmentURL, alt, parent }
      attachments.set(id, file)
      const beside = attached.get(parent)
      if (beside) beside.push(file)
      else attached.set(parent, [file])
    } else if (types.has(item.type)) {
      records.set(item.id, item)
      comments += item.comments
      if (item.hasFields) withFields++
    } else {
      others.set(item.type, (others.get(item.type) ?? 0) + 1)
      savedLeft -= item.type === "wp_block" ? content.length : 0
      if (item.type === "wp_block" && savedLeft >= 0) saved.set(item.id, content)
    }
  }
  const home = urls.at(-1)
  if (!home) throw fail("names no address of its site")
  const hosts = new Set(urls.map(hostOf))

  offsets.sort(([one], [two]) => one - two)
  /** The time difference of the site around `local`, as the nearest item with both dates has it. */
  const offsetAt = (local: number): number => {
    let [low, high] = [0, offsets.length - 1]
    while (low < high) {
      const middle = (low + high) >> 1
      if (offsets[middle]![0] < local) low = middle + 1
      else high = middle
    }
    const [after, before] = [offsets[low], offsets[low - 1]]
    if (!after) return 0
    return before && local - before[0] < after[0] - local ? before[1] : after[1]
  }
  const dateOf: Outline["dateOf"] = ({ date, dateGMT }) => {
    const local = stamp(date)
    const time = stamp(dateGMT) ?? (local === undefined ? undefined : local - offsetAt(local))
    return time === undefined ? undefined : new Date(time)
  }

  const targetOf = (item: Kept): Target => {
    if (item.status === "trash") return { to: "trash" }
    if (item.status === "private") return { to: "draft", because: "private" }
    if (item.status !== "publish" && item.status !== "future") return { to: "draft" }
    if (item.password !== "") return { to: "draft", because: "protected by a password" }
    const date = dateOf(item)
    if (!date) return { to: item.status === "publish" ? "published" : "draft" }
    return { to: date > now ? "scheduled" : "published", at: date.toISOString() }
  }
  const pathOf = (record: Kept, collection: string, target: Target): string | null => {
    const own = slugOf(record)
    if (own === "") return null
    const link = record.link === "" ? null : URL.parse(record.link, home)
    const isHome = link !== null && link.search === "" && hosts.has(hostOf(link)) && pathKey(link) === pathKey(home)
    if (record.type === "page" && target.to === "published" && isHome) return "/"
    const names = [own]
    let above = records.get(record.parent)
    for (let count = 0; above && above.type === record.type && count < PARENTS_MAX; count++) {
      const name = slugOf(above)
      if (name !== "") names.unshift(name)
      above = records.get(above.parent)
    }
    const prefix = prefixes.get(collection) ?? (record.type === "page" ? "" : `/${collection}`)
    return `${prefix}/${names.join("/")}`
  }

  const oldAddress = (link: string): URL | undefined => {
    const url = link === "" ? null : URL.parse(link, home)
    return url && hosts.has(hostOf(url)) ? url : undefined
  }
  const oldPath: Outline["oldPath"] = (link) => {
    const url = oldAddress(link)
    return url?.search === "" ? pathKey(url) : undefined
  }
  const places = new Map<string, Place>()
  const moved = new Map<string, string>()
  for (const [id, record] of records) {
    const collection = types.get(record.type)!
    const target = targetOf(record)
    const path = pathOf(record, collection, target)
    places.set(id, { collection, path, target })
    const old = oldPath(record.link)
    if (path !== null && old !== undefined && isLive(target)) moved.set(old, path)
  }
  records.clear()

  const files = new Map<string, Attachment>()
  /** By the path and the query, which alone tells the files of a script such as `/thumb.php?src=/a.jpg` apart. */
  const exact = new Map<string, Attachment>()
  const isNamedByPath = (url: URL) => url.search === "" || PICTURE.test(url.pathname)
  for (const file of attachments.values()) {
    const url = URL.parse(file.url)
    if (url && isNamedByPath(url) && !files.has(uneditedOf(pathKey(url)))) files.set(uneditedOf(pathKey(url)), file)
  }
  for (const file of attachments.values()) {
    const url = URL.parse(file.url)
    if (url && isNamedByPath(url)) files.set(pathKey(url), file)
    if (url) exact.set(pathKey(url) + url.search, file)
  }

  return {
    address: `${hostOf(home)}${withoutSlash(home.pathname)}`,
    host: hostOf(home),
    authors,
    places,
    attachments,
    gallery: (id, ids) =>
      (ids ? ids.flatMap((one) => attachments.get(one) ?? []) : (attached.get(id) ?? [])).filter(({ url }) =>
        PICTURE.test(URL.parse(url)?.pathname ?? ""),
      ),
    savedBlock: (id) => saved.get(id),
    others,
    comments,
    withFields,
    dateOf,
    oldPath,
    hasQuery: (link) => Boolean(oldAddress(link)?.search),
    linkOf(href) {
      const url = href.startsWith("#") ? null : URL.parse(href, home)
      if (!url || !/^https?:$/.test(url.protocol) || !hosts.has(hostOf(url))) return undefined
      // On any other path it is a parameter of something else, such as the page of a forum.
      const id = pathKey(url) === pathKey(home) ? (url.searchParams.get("p") ?? url.searchParams.get("page_id")) : null
      const place = id === null ? undefined : places.get(id)
      const path = id === null ? moved.get(pathKey(url)) : place && isLive(place.target) ? place.path : undefined
      return path === null || path === undefined ? undefined : `${encodeURI(path)}${url.hash}`
    },
    fileOf(src, isPicture) {
      const given = URL.parse(src, home)
      if (!given || !/^https?:$/.test(given.protocol)) return undefined
      const url = ownOf(given)
      let file = exact.get(pathKey(url) + url.search)
      for (const path of originalsOf(pathKey(url))) if ((file ??= files.get(path))) break
      const fileHost = file && URL.parse(file.url)
      if (file && fileHost && (hosts.has(hostOf(url)) || hostOf(fileHost) === hostOf(url)))
        return { url: file.url, alt: file.alt }
      if (!isPicture || !hosts.has(hostOf(url))) return undefined
      url.hash = ""
      return { url: url.href, alt: "" }
    },
  }
}

/** Whether visitors read an entry at its path, now or when its time comes. */
export const isLive = ({ to }: Target): boolean => to === "published" || to === "scheduled"
