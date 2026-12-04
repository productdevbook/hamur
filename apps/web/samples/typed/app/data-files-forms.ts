import source from "./data/intro.md?raw"
import rows from "./data/rows.jsonl?raw"

export const markdownSource: string = source
export const records: unknown[] = rows
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line))
