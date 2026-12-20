import { createError } from "hamur/server"

/** `settings.comments` of a site. */
export interface CommentSettings {
  /** The collections whose entries take comments. */
  collections: string[]
  /** Whether a visitor without an account may comment. */
  guests: boolean
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The `settings.comments` of a site; no collection takes comments without it. */
export function commentsOf({ comments }: Readonly<Record<string, unknown>>): CommentSettings {
  if (!isRecord(comments) || !Array.isArray(comments.collections)) return { collections: [], guests: false }
  return {
    collections: comments.collections.filter((name) => typeof name === "string"),
    guests: comments.guests === true,
  }
}

/** A `comments` as a save stores it, or the 422; `collections` are those of the site whose entries can take comments. */
export function checkComments(value: unknown, collections: readonly string[]): CommentSettings {
  const refuse = (message: string) => createError({ status: 422, message: `settings.comments${message}` })
  if (!isRecord(value)) throw refuse(` must be { collections, guests } (got ${JSON.stringify(value)})`)
  const other = Object.keys(value).find((key) => key !== "collections" && key !== "guests")
  if (other !== undefined) throw refuse(` has no key ${JSON.stringify(other)}`)
  const { collections: named, guests } = value
  if (!Array.isArray(named)) throw refuse(`.collections must be an array of names (got ${JSON.stringify(named)})`)
  const unknown: unknown = named.find((name) => !collections.includes(name as string))
  if (unknown !== undefined)
    throw refuse(`.collections: no collection ${JSON.stringify(unknown)} with entries on this site`)
  if (typeof guests !== "boolean") throw refuse(`.guests must be true or false (got ${JSON.stringify(guests)})`)
  return { collections: [...new Set(named as string[])], guests }
}
