/** A chunk an `import()` of the app loads: the CSS files it links, and the ids of the `import()`s it reaches in turn. */
export interface LazyChunk {
  css: string[]
  loads?: string[]
}

/** The CSS of the chunks pages load with `import()`, which no page's own stylesheet holds. */
export interface LazyStylesTable {
  /** By CSS key: the ids of the `import()`s its chunk reaches. */
  keys: Record<string, string[]>
  /** By id: the position in `chunks` of the chunk the `import()` loads. */
  marks: Record<string, number>
  chunks: LazyChunk[]
  /** By CSS key: the CSS files of everything its `import()`s reach that its own stylesheet does not hold, in the order that stylesheet would have them; each stands behind all it holds. */
  order: Record<string, string[]>
  /** Each CSS file of a chunk whose rules another stylesheet has too, and the URLs of those: a page with one of them behind the file's place links the file no second time. */
  held: Array<{ css: string; by: string[] }>
}

/** What a CSS key brings to a page: its own stylesheets, then those of its `import()`s in `order`. */
export interface KeyStyles<Sheet> {
  key: string
  own: readonly Sheet[]
  later: readonly Sheet[]
}

/** A stylesheet at its place in a page: `zone` 0 with the app modules', 1 with the root's and the layout's, 2 with the routes'. */
export interface PlacedStyle<Sheet = string> {
  sheet: Sheet
  zone: 0 | 1 | 2
  /** One an `import()` loads. */
  lazy: boolean
}

const zoneOf = (key: string): 0 | 1 | 2 => (key === "app" ? 0 : key === "root" || key.startsWith("layout/") ? 1 : 2)

/**
 * Every stylesheet a page of `keys`, outermost first, can link, in cascade order: that of a page whose keys hold in one stylesheet each what
 * their `import()`s load. So one of an `import()` stands at the last key that has it, and not at all where a stylesheet behind that holds its rules.
 */
export function placeStyles<Sheet>(
  keys: readonly KeyStyles<Sheet>[],
  holders: (sheet: Sheet) => readonly Sheet[],
): PlacedStyle<Sheet>[] {
  const own = new Set<Sheet>()
  const all: PlacedStyle<Sheet>[] = []
  for (const { key, own: sheets, later } of keys) {
    const zone = zoneOf(key)
    for (const sheet of sheets) if (!own.has(sheet)) all.push({ sheet, zone, lazy: !own.add(sheet) })
    for (const sheet of later) all.push({ sheet, zone, lazy: true })
  }
  const behind = new Set<Sheet>()
  return all
    .reverse()
    .filter(({ sheet, lazy }) => {
      if (lazy && (behind.has(sheet) || holders(sheet).some((holder) => behind.has(holder)))) return false
      behind.add(sheet)
      return true
    })
    .reverse()
}

/** The CSS files of the chunks a page of the CSS keys `keys` loaded: of its `import()`s, those `ran` says ran, and theirs in turn. */
export function lazyReached(
  { keys: imports, marks, chunks }: Pick<LazyStylesTable, "keys" | "marks" | "chunks">,
  keys: readonly string[],
  ran: (id: string) => boolean,
): Set<string> {
  const files = new Set<string>()
  const seen = new Set(keys.flatMap((key) => (Object.hasOwn(imports, key) ? imports[key]! : [])))
  for (const id of seen) {
    if (!ran(id)) continue
    const { css, loads = [] } = chunks[marks[id]!]!
    for (const file of css) files.add(file)
    for (const next of loads) seen.add(next)
  }
  return files
}

/** The global Set of the ids of the `import()`s the server ran, which the marks of the server build add to. */
export const LAZY_RAN = "__hamur_lazy"

const globals = globalThis as unknown as Record<string, ReadonlySet<string> | undefined>

export const lazyRan = (): ReadonlySet<string> => globals[LAZY_RAN] ?? new Set()

export const forgetLazyRan = (): void => {
  delete globals[LAZY_RAN]
}

const MARK = "<!--hamur-lazy:"
const MARKED = /<!--hamur-lazy:(.*?)-->/g

/** Stands in a prerendered document where the tag of a CSS file of `lazyMark` may go. */
export const LAZY_PLACE = `${MARK}-->`

/** What the first `LAZY_PLACE` of a document says of them all. */
interface LazyPlaces extends Pick<LazyStylesTable, "keys" | "marks" | "chunks"> {
  /** The tag of each place, in document order. */
  tags: string[]
}

/** Takes the place of a document's first `LAZY_PLACE`: which `import()` of the page brings the file of each, `tags` being the files and their tags in document order. */
export function lazyMark(
  table: LazyStylesTable,
  keys: readonly string[],
  tags: ReadonlyArray<readonly [url: string, tag: string]>,
): string {
  const at = new Map(tags.map(([url], index) => [url, String(index)]))
  const ids = new Set(keys.flatMap((key) => (Object.hasOwn(table.keys, key) ? table.keys[key]! : [])))
  const places: LazyPlaces = { keys: { "": [...ids] }, marks: {}, chunks: [], tags: tags.map(([, tag]) => tag) }
  const positions = new Map<number, number>()
  for (const id of ids) {
    const from = table.marks[id]!
    if (!positions.has(from)) {
      const { css, loads } = table.chunks[from]!
      positions.set(from, places.chunks.length)
      places.chunks.push({ css: css.flatMap((url) => at.get(url) ?? []), ...(loads ? { loads } : {}) })
      for (const next of loads ?? []) ids.add(next)
    }
    places.marks[id] = positions.get(from)!
  }
  const text = JSON.stringify(places).replace(
    /[<>-]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )
  return `${MARK}${text}-->`
}

/** The part of `html` from its first mark to its last, and where it stands. */
export function lazyMarkIn(html: string): { at: number; mark: string } | undefined {
  const at = html.indexOf(MARK)
  return at < 0 ? undefined : { at, mark: html.slice(at, html.indexOf("-->", html.lastIndexOf(MARK)) + 3) }
}

/** `html` with the tag of each CSS file an `import()` `ran` says ran brings at its place, and nothing at the others. */
export function fillLazyMark(html: string, ran: (id: string) => boolean): string {
  let places: LazyPlaces | undefined
  let files = new Set<string>()
  let at = 0
  return html.replace(MARKED, (_, text: string) => {
    if (text) {
      places = JSON.parse(text) as LazyPlaces
      files = lazyReached(places, [""], ran)
      at = 0
    }
    const index = at++
    return files.has(String(index)) ? (places?.tags[index] ?? "") : ""
  })
}
