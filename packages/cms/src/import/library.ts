import { rm } from "node:fs/promises"
import { join } from "node:path"
import { extensionOf, sniffMedia } from "../server/media-type.ts"
import { decodedPath } from "../server/paths.ts"
import { download, NO_MEDIA, reasonOf, type Downloaded, type Send } from "./download.ts"
import { hashOf, shortHash } from "./hash.ts"
import type { Site } from "./site.ts"

/** The characters of a file's own name that are kept. */
const NAME_MAX = 100
/** How many bytes the type of a file is read from. */
const HEAD = 65_536
/** The mark of the address or the bytes a file came from, before the number and the extension the library gives its name. */
const MARK = /-([0-9a-f]{12})(?:-\d+)?\.[a-z0-9]+$/

export interface LibraryOptions {
  /** Unset in a dry run, which asks nobody. */
  site: Site | undefined
  send: Send
  /** The folder downloads pass through. */
  dir: string
  /** The folder of the library for a file that is fetched from `url`. */
  folderOf(url: URL): string
  /** Is told of each file that is left out, by its address or its name. */
  left(address: string, problem: string): void
}

/**
 * What an import brings to the media library of a site. The name of each file carries a mark of the address or the bytes it came from, so one an
 * earlier run uploaded is found again and not uploaded twice.
 */
export function createLibrary({ site, send, dir, folderOf, left }: LibraryOptions) {
  const counts = { made: 0, there: 0, left: 0 }
  const known = new Map<string, Promise<string | undefined>>()
  const keepOnce = new Map<string, Promise<string | undefined>>()
  const folders = new Map<string, Promise<Map<string, string>>>()

  const marksOf = async (folder: string) => {
    const marks = new Map<string, string>()
    for (const { name, id } of await site!.files({ folder })) {
      const mark = MARK.exec(name)?.[1]
      if (mark !== undefined) marks.set(mark, id)
    }
    return marks
  }

  interface Source {
    mark: string
    folder: string
    /** Its name with the extension, which the type of its bytes replaces. */
    name: string
    /** What the report calls it. */
    address: string
    alt: string
    get(): Promise<Downloaded | { problem: string }>
  }

  async function keep({ mark, folder, name, address, alt, get }: Source): Promise<string | undefined> {
    const refuse = (problem: string) => {
      counts.left++
      left(address, problem)
      return undefined
    }
    if (!site) {
      counts.made++
      return DRY_ID
    }
    let marks = folders.get(folder)
    if (!marks) folders.set(folder, (marks = marksOf(folder)))
    const id = (await marks).get(mark) ?? (await site.files({ text: `-${mark}` }))[0]?.id
    if (id !== undefined) {
      counts.there++
      return id
    }
    if ((await site.files({ text: `-${mark}`, trash: true })).length) return refuse("is in the trash of the library")
    const got = await get()
    if ("problem" in got) return refuse(got.problem)
    const own = name.replace(/\.[a-z0-9]{1,8}$/i, "")
    const stem = [...own.replace(/[\\\x00-\x1f\x7f]+/g, "-")].slice(0, NAME_MAX).join("").trim() || "file"
    const { type, bytes } = got
    const made = await site.upload(got.file, { name: `${stem}-${mark}.${extensionOf(type)}`, folder, type, bytes, alt })
    if ("problem" in made) return refuse(made.problem)
    counts.made++
    return made.id
  }

  async function bring(url: URL, alt: string): Promise<string | undefined> {
    const path = decodedPath(url.pathname)
    const mark = shortHash(`${url.host}${path}${url.search}`, 12)
    const file = join(dir, mark)
    const name = path.slice(path.lastIndexOf("/") + 1)
    const get = () => download(url.href, file, send)
    const id = await keep({ mark, folder: folderOf(url), name, address: url.href, alt, get })
    await rm(file, { force: true })
    return id
  }

  async function bringFile(file: string, { folder, named, alt }: LocalFile): Promise<string | undefined> {
    const source = Bun.file(file)
    const refuse = (problem: string) => {
      counts.left++
      left(named, problem)
      return undefined
    }
    let type: string | undefined
    let mark: string
    try {
      type = sniffMedia(await source.slice(0, HEAD).bytes())
      if (type === undefined) return refuse(NO_MEDIA)
      mark = (await hashOf(source.stream())).slice(0, 12)
    } catch (error) {
      return refuse(`cannot be read: ${reasonOf(error)}`)
    }
    const name = named.slice(named.lastIndexOf("/") + 1)
    const got = { file, bytes: source.size, type }
    const get = async () => got
    const id = keepOnce.get(mark) ?? keep({ mark, folder, name, address: named, alt, get })
    keepOnce.set(mark, id)
    return id
  }

  return {
    counts,
    /** The id of the file at `address` in the library, where it is brought once; `undefined` for one that could not be. */
    idOf(address: string, alt: string): Promise<string | undefined> {
      const url = URL.parse(address)
      const key = url ? `${url.host}${decodedPath(url.pathname)}${url.search}` : address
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
    /** The id of `file`, a file of this machine, in the library, where its bytes are brought once, whatever its name. */
    idOfFile(file: string, local: LocalFile): Promise<string | undefined> {
      let id = known.get(file)
      if (!id) known.set(file, (id = bringFile(file, local)))
      return id
    },
  }
}

/** Where a file of this machine goes: its folder in the library, its name in the report, which it keeps, and its alternative text. */
export interface LocalFile {
  folder: string
  named: string
  alt: string
}

/** Stands for the id of a file in a dry run. */
const DRY_ID = "00000000-0000-4000-8000-000000000000"

export type Library = ReturnType<typeof createLibrary>
