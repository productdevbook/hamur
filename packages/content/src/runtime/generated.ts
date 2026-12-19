import type { ContentEntry } from "../types.ts"

/** A field of a page the build can make from the file's body or from another field, when the file does not write it. */
export type GeneratedField = "title" | "description" | "seo.title" | "seo.description"

/** A chunk of entries as a module; `generated`, of a mixed collection alone, has the fields the build made of each entry, in their order. */
export interface LoadedChunk {
  default: ContentEntry[]
  generated?: ReadonlyArray<readonly GeneratedField[]>
}

const records = new WeakMap<ContentEntry, readonly GeneratedField[]>()

/** Records beside `entry`, not in it, the fields the build made; every other one is the file's own. */
export function setGenerated(entry: ContentEntry, fields: readonly GeneratedField[]): void {
  records.set(entry, fields)
}

/** The fields the build made of the file entry `entry`; none for a copy of it, which has no record. */
export const generatedIn = (entry: ContentEntry): readonly GeneratedField[] => records.get(entry) ?? []

/** The entries of a loaded chunk, each with its record again. */
export function entriesOf({ default: entries, generated }: LoadedChunk): ContentEntry[] {
  generated?.forEach((fields, at) => setGenerated(entries[at]!, fields))
  return entries
}
