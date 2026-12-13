/** The chunk table of the page shown, the first or the last a swap brought in: chunk specifier to the URL of its file. */
const table = new Map<string, string>()

/** Makes `chunks`, the `chunks` member of a page's payload, the chunk table, in place of the one before. */
export function setChunkTable(chunks: Record<string, string> | undefined): void {
  table.clear()
  for (const [specifier, url] of Object.entries(chunks ?? {})) table.set(specifier, url)
}

/** The URL the chunk table gives `specifier`, `undefined` when it names none. */
export const tableURL = (specifier: string): string | undefined => table.get(specifier)
