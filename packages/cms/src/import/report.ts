import type { Tally } from "./tally.ts"

/** `text` with its control characters, and those that change the direction of a line, written out: a file that is not trusted changes nothing of the terminal. */
export const printable = (text: string): string =>
  text.replace(
    /[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/g,
    (character) => `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )

export const grouped = (count: number): string => String(count).replace(/\B(?=(\d{3})+$)/g, " ")
export const plural = (count: number, one: string, many: string = `${one}s`): string =>
  `${grouped(count)} ${count === 1 ? one : many}`

/** The line of a redirect left out, since it would tell its path to those who may not read the entry. */
export const closedRedirect = (from: string, collection: string): string =>
  `no redirect from ${from}: not everyone reads the collection ${collection} of the entry it leads to`

const FATES = { published: "published", scheduled: "scheduled", draft: "as drafts", trash: "in the trash" }

/** A line for each collection, `posts: 2 published, 1 as drafts`, by what became of its entries. */
export function tellFates(collections: ReadonlyMap<string, Tally>, say: (line: string) => void): void {
  for (const [collection, made] of collections) {
    const parts = Object.entries(FATES).flatMap(([fate, words]) => {
      const count = made.names.get(fate)?.count ?? 0
      return count ? [`${grouped(count)} ${words}`] : []
    })
    if (parts.length) say(`${collection}: ${parts.join(", ")}`)
  }
}

/** How many entries of an earlier run got files it could not bring. */
export function tellMended(count: number, say: (line: string) => void): void {
  if (count) say(`media: ${plural(count, "entry", "entries")} of an earlier run got the files missing then`)
}

/** The entries that were there and are not what `source`, the folder or the archive, has: they were edited, or are of another import. */
export function tellKept({ names }: Tally, source: string, say: (line: string) => void): void {
  for (const { count, first } of names.values())
    say(`kept: ${plural(count, "entry", "entries")} of the site, not as in the ${source}, first ${first}`)
}

export interface Summary {
  isDry: boolean
  collections: ReadonlyMap<string, Tally>
  media: number
  /** What was there already. */
  skipped: number
  refused: number
  more?: string[]
}

/** The last line of a report. */
export const summaryOf = ({ isDry, collections, media, skipped, refused, more = [] }: Summary): string =>
  [
    `${isDry ? "would import" : "imported"} ${[
      ...[...collections].map(([name, made]) => `${grouped(made.total)} ${name}`),
      `${grouped(media)} media`,
    ].join(", ")}`,
    ...(skipped ? [`skipped ${grouped(skipped)} (exists)`] : []),
    ...(refused ? [`${grouped(refused)} not imported`] : []),
    ...more,
  ].join("; ")

/** How many refusals of one reason are named. */
const NAMED_MAX = 5

/** What could not be imported. Each is named with its reason, but of one that refuses many, such as a plan that is full, only the first are. */
export class Refusals {
  count = 0
  readonly #reasons = new Map<string, { words: string; count: number }>()
  readonly #say: (line: string) => void
  constructor(say: (line: string) => void) {
    this.#say = say
  }
  add(words: string, named: string, problem: string): void {
    this.count++
    const key = `${words}: ${problem}`
    const met = this.#reasons.get(key) ?? { words, count: 0 }
    this.#reasons.set(key, met)
    if (++met.count <= NAMED_MAX) this.#say(`${words}: ${named}: ${problem}`)
  }
  /** Counts those that were not named. */
  tell(): void {
    for (const [key, { words, count }] of this.#reasons)
      if (count > NAMED_MAX) this.#say(`${words}: ${grouped(count - NAMED_MAX)} more${key.slice(words.length)}`)
  }
}
