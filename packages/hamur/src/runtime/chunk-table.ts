/**
 * What the page's islands that wait for a directive import, which the document does not preload: `of` gives, by the chunk key of an
 * island, a library's entry or the islands' app, the positions in `keys` of its static closure, dependencies first. Each of
 * `keys` is one the import map names, or the URL of a file that it does not.
 */
export interface WaitingChunks {
  keys: string[]
  of: Record<string, number[]>
  /** By the same key, the keys of the chunks it runs whose `import()`s a part of the chunk graph lists. */
  loads?: Record<string, string[]>
  /** Config `app.crossOrigin`. */
  crossOrigin?: "anonymous" | "use-credentials"
}

/** The chunk table of the page shown, the first or the last a swap brought in: chunk specifier to the URL of its file. */
let table: Record<string, string> = {}

let waiting: WaitingChunks | undefined

/** Makes `chunks` and `waits`, the members `chunks` and `waiting` of a page's payload, the page's, in place of those before. */
export function setChunkTable(chunks: Record<string, string> | undefined, waits?: WaitingChunks): void {
  table = chunks ?? {}
  waiting = waits
}

/** The URL the chunk table gives `specifier`, `undefined` when it names none. */
export const tableURL = (specifier: string): string | undefined =>
  Object.hasOwn(table, specifier) ? table[specifier] : undefined

export const waitingChunks = (): WaitingChunks | undefined => waiting
