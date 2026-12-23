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
  /** Each CSS file of a chunk whose rules another stylesheet has too, and the URLs of those: a document with one of them links the file no second time. */
  held: Array<{ css: string; by: string[] }>
}

/** Adds each of `urls` that `list` lacks, in front of the first later one it has. */
export function mergeInOrder(list: string[], urls: readonly string[]): string[] {
  urls.forEach((url, at) => {
    if (list.includes(url)) return
    const next = urls.slice(at + 1).find((later) => list.includes(later))
    if (next === undefined) list.push(url)
    else list.splice(list.indexOf(next), 0, url)
  })
  return list
}

/** The CSS files a page of the CSS keys `keys` links behind its own stylesheets `own`: those of the chunks its `import()`s `ran` says ran load. */
export function lazyCss(
  table: LazyStylesTable,
  keys: readonly string[],
  own: readonly string[],
  ran: (id: string) => boolean,
): string[] {
  const list: string[] = []
  const seen = new Set<string>(keys.flatMap((key) => (Object.hasOwn(table.keys, key) ? table.keys[key]! : [])))
  for (const id of seen) {
    if (!ran(id)) continue
    const { css, loads = [] } = table.chunks[table.marks[id]!]!
    mergeInOrder(list, css)
    for (const next of loads) seen.add(next)
  }
  const held = new Set(table.held.flatMap(({ css, by }) => (by.some((url) => own.includes(url)) ? css : [])))
  return list.filter((url) => !held.has(url) && !own.includes(url))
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
const START = ""

/** Stands in a prerendered document for the links of `lazyCss`, which `fillLazyMark` writes: what the page can reach, with each file as its tag. */
export function lazyMark(
  table: LazyStylesTable,
  keys: readonly string[],
  own: readonly string[],
  tagOf: (url: string) => string,
): string {
  const linked = new Set(lazyCss(table, keys, own, () => true))
  if (!linked.size) return ""
  const start = [...new Set(keys.flatMap((key) => (Object.hasOwn(table.keys, key) ? table.keys[key]! : [])))]
  const reached: LazyStylesTable = { keys: { [START]: start }, marks: {}, chunks: [], held: [] }
  const at = new Map<number, number>()
  const ids = new Set(start)
  for (const id of ids) {
    const from = table.marks[id]!
    if (!at.has(from)) {
      const { css, loads } = table.chunks[from]!
      at.set(from, reached.chunks.length)
      reached.chunks.push({ css: css.filter((url) => linked.has(url)).map(tagOf), ...(loads ? { loads } : {}) })
      for (const next of loads ?? []) ids.add(next)
    }
    reached.marks[id] = at.get(from)!
  }
  const text = JSON.stringify(reached).replace(
    /[<>-]/g,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )
  return `${MARK}${text}-->`
}

/** The first mark of `html` and where it stands. */
export function lazyMarkIn(html: string): { at: number; mark: string } | undefined {
  const at = html.indexOf(MARK)
  return at < 0 ? undefined : { at, mark: html.slice(at, html.indexOf("-->", at) + 3) }
}

/** `html` with the links of each `import()` `ran` says ran in place of its mark. */
export const fillLazyMark = (html: string, ran: (id: string) => boolean): string =>
  html.replace(MARKED, (_, text: string) => lazyCss(JSON.parse(text) as LazyStylesTable, [START], [], ran).join(""))
