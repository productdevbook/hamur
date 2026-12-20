import { paxRecords, tarHeader } from "hamur/server/internal"
import { chunksOf } from "../server/tar.ts"
import { reasonOf } from "./download.ts"

type Bytes = Uint8Array<ArrayBuffer>

/** A file of an archive; what is not read of `body` is passed over once the next file is asked for. */
export interface ArchiveFile {
  name: string
  size: number
  body: AsyncIterable<Bytes>
}

const BLOCK = 512
const PAX_MAX = 65_536
/** The zeros that may follow the end of an archive, which some writers fill up to a record. */
const PADDING_MAX = 1_048_576

/** The bytes of the tar in `file`, which a gzip archive is unpacked to as they are read. */
export async function* tarBytes(file: Blob, fail: (problem: string) => Error): AsyncGenerator<Bytes, void> {
  const [first, second] = await file.slice(0, 2).bytes()
  const bytes = file.stream() as ReadableStream<Bytes>
  try {
    yield* chunksOf(first === 0x1f && second === 0x8b ? bytes.pipeThrough(new DecompressionStream("gzip")) : bytes)
  } catch (error) {
    throw fail(`is damaged or cut short: ${reasonOf(error)}`)
  }
}

const isZero = (bytes: Uint8Array) => bytes.every((byte) => byte === 0)

/**
 * The files of a tar (POSIX.1-2017 pax, "ustar Interchange Format"), one at a time, from `chunks` and held nowhere. An archive is not trusted: a header with a wrong
 * checksum, a link or anything else that is no file or folder, a path that leaves the archive, one that ends before its end and one that goes on after it are refused.
 */
export async function* untar(
  chunks: AsyncIterable<Bytes>,
  fail: (problem: string) => Error,
): AsyncGenerator<ArchiveFile, void> {
  const source = chunks[Symbol.asyncIterator]()
  let held: Bytes = new Uint8Array(0)

  async function some(most: number): Promise<Bytes> {
    while (!held.length) {
      const { done, value } = await source.next()
      if (done) throw fail("is cut short")
      held = value
    }
    const part = held.subarray(0, most)
    held = held.subarray(part.length)
    return part
  }
  async function exactly(count: number): Promise<Bytes> {
    const all = new Uint8Array(count)
    for (let at = 0; at < count;) {
      const part = await some(count - at)
      all.set(part, at)
      at += part.length
    }
    return all
  }
  /** Fails unless nothing but zeros is left; reading them all lets gzip judge its own checksum too. */
  async function end(): Promise<void> {
    for (let count = 0; ; count += held.length) {
      if (count > PADDING_MAX || !isZero(held)) throw fail("goes on after its end")
      const { done, value } = await source.next()
      if (done) return
      held = value
    }
  }
  const read = <T>(what: () => T): T => {
    try {
      return what()
    } catch {
      throw fail("is damaged, or no archive: a header of it has a wrong checksum")
    }
  }

  try {
    let pax: ReadonlyMap<string, string> = new Map()
    for (;;) {
      const block = await exactly(BLOCK)
      if (isZero(block)) {
        if (!isZero(await exactly(BLOCK))) throw fail("goes on after its end")
        return await end()
      }
      const { type, size, path } = read(() => tarHeader(block, pax))
      if (!Number.isSafeInteger(size)) throw fail("is damaged: a size in it is no number")
      const padding = (BLOCK - (size % BLOCK)) % BLOCK
      if (type === "x" || type === "g") {
        if (size > PAX_MAX) throw fail("is damaged: a header of it is too long")
        const records = await exactly(size)
        if (type === "x") pax = read(() => paxRecords(records))
        await exactly(padding)
        continue
      }
      pax = new Map()
      const name = path.replace(/^(?:\.\/)+/, "")
      if (/^\/|\\|\0/.test(name) || name.split("/").includes(".."))
        throw fail(`holds ${JSON.stringify(path)}, a path outside the archive`)
      if (type !== "0" && type !== "\0" && type !== "5")
        throw fail(`holds ${JSON.stringify(path)}, which is a link or something else that is no file`)
      let left = size
      const body = (async function* () {
        while (left > 0) {
          const part = await some(left)
          left -= part.length
          yield part
        }
      })()
      if (type !== "5") yield { name, size, body }
      while (left > 0) left -= (await some(left)).length
      await exactly(padding)
    }
  } finally {
    await source.return?.()
  }
}
