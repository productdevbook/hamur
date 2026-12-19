import type { ContentEntry } from "../types.ts"

/** The warning of an entry `output` is written without. */
export const leftOut = ({ collection, id }: ContentEntry, output: string, error: unknown): string =>
  `entry ${JSON.stringify(`${collection}/${id}`)} is left out of ${output}: ${error instanceof Error ? error.message : String(error)}`
