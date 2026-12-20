import { createError } from "hamur/server"

/** D1 holds at most 2,000,000 bytes in a row; the limit is the same on every connector, so a site moves between databases unchanged. */
export const ENTRY_MAX_BYTES = 1_900_000

const encoder = new TextEncoder()

const bytesOf = (text: string): number => encoder.encode(text).byteLength

/** The byte length of a row's text and JSON columns as they are written; a number, a flag, a date or an empty column holds none. */
export function entrySize(row: Record<string, unknown>): number {
  let size = 0
  for (const value of Object.values(row)) {
    if (typeof value === "string") size += bytesOf(value)
    else if (typeof value === "object" && value !== null && !(value instanceof Date))
      size += bytesOf(JSON.stringify(value))
  }
  return size
}

/** Throws the 413 of an entry whose row is over `ENTRY_MAX_BYTES`. */
export function assertEntryFits(row: Record<string, unknown>): void {
  const size = entrySize(row)
  if (size > ENTRY_MAX_BYTES) throw entryTooLarge(size)
}

/** The 413 of an entry of `size` bytes. */
export const entryTooLarge = (size: number) =>
  createError({
    status: 413,
    message: `This entry is ${(size / 1_000_000).toFixed(1)} MB; an entry holds at most ${(ENTRY_MAX_BYTES / 1_000_000).toFixed(1)} MB of text and blocks. Move images to the media library or split the page.`,
  })
