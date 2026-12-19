import { join } from "node:path"
import { extensionOf } from "../server/media-type.ts"
import { decodedPath } from "../server/paths.ts"
import type { AdminMedia } from "../server/media.ts"
import { download, type Send } from "./download.ts"
import type { Site } from "./site.ts"

/** The characters of a file's own name that are kept. */
const NAME_MAX = 100
/** The mark of the address a file came from, before the number and the extension the library gives its name. */
const MARK = /-([0-9a-f]{12})(?:-\d+)?\.[a-z0-9]+$/

export const shortHash = (text: string, length: number): string =>
  new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, length)

export interface LibraryOptions {
  /** Unset in a dry run, which asks nobody. */
  site: Site | undefined
  send: Send
  /** The folder downloads pass through. */
  dir: string
  /** The host of the old site, the folder its files go to. */
  host: string
  left(url: string, problem: string): void
}

/**
 * The files of the old site in the media library of the new one. The name of each carries a mark of the address it came from, so a file an
 * earlier run uploaded is found again and not uploaded twice.
 */
export function createLibrary({ site, send, dir, host, left }: LibraryOptions) {
  const counts = { made: 0, there: 0, left: 0 }
  const known = new Map<string, Promise<string | undefined>>()
  const folders = new Map<string, Promise<Map<string, AdminMedia>>>()

  const folderOf = (path: string) => {
    const [, month] = /\/uploads\/(?:sites\/\d+\/)?(\d{4}\/\d{2})\//.exec(path) ?? []
    return ["wordpress", host, ...(month === undefined ? [] : [month])].join("/")
  }
  const marksOf = async (folder: string) => {
    const marks = new Map<string, AdminMedia>()
    for (const file of await site!.files({ folder })) {
      const mark = MARK.exec(file.name)?.[1]
      if (mark !== undefined) marks.set(mark, file)
    }
    return marks
  }

  async function bring(url: URL, alt: string): Promise<string | undefined> {
    const path = decodedPath(url.pathname)
    const mark = shortHash(`${url.host}${path}`, 12)
    const refuse = (problem: string) => {
      counts.left++
      left(url.href, problem)
      return undefined
    }
    if (!site) {
      counts.made++
      return DRY_ID
    }
    const folder = folderOf(path)
    let marks = folders.get(folder)
    if (!marks) folders.set(folder, (marks = marksOf(folder)))
    const there = (await marks).get(mark) ?? (await site.files({ text: `-${mark}` }))[0]
    if (there) {
      counts.there++
      if (there.alt === null && alt !== "") await site.describe(there.id, alt)
      return there.id
    }
    if ((await site.files({ text: `-${mark}`, trash: true })).length) return refuse("is in the trash of the library")
    const got = await download(url.href, join(dir, mark), send)
    if ("problem" in got) return refuse(got.problem)
    const own = path.slice(path.lastIndexOf("/") + 1).replace(/\.[a-z0-9]{1,8}$/i, "")
    const stem = [...own.replace(/[\\\x00-\x1f\x7f]+/g, "-")].slice(0, NAME_MAX).join("").trim() || "file"
    const { type, bytes } = got
    const made = await site.upload(got.file, { name: `${stem}-${mark}.${extensionOf(type)}`, folder, type, bytes, alt })
    await Bun.file(got.file).delete()
    if ("problem" in made) return refuse(made.problem)
    counts.made++
    return made.id
  }

  return {
    counts,
    /** The id of the file at `address` in the library, where it is brought once; `undefined` for one that could not be. */
    idOf(address: string, alt: string): Promise<string | undefined> {
      const url = URL.parse(address)
      const key = url ? `${url.host}${decodedPath(url.pathname)}` : address
      let id = known.get(key)
      if (!id) {
        if (url) id = bring(url, alt)
        else {
          counts.left++
          left(address, "is no address")
          id = Promise.resolve(undefined)
        }
        known.set(key, id)
      }
      return id
    },
  }
}

/** Stands for the id of a file in a dry run. */
const DRY_ID = "00000000-0000-4000-8000-000000000000"

export type Library = ReturnType<typeof createLibrary>
