import { createError } from "hamur/server"
import type { BlobDriver, ReadSecret, ResolvedBlobDriver } from "../types.ts"

export type OpenDriver<C extends ResolvedBlobDriver = ResolvedBlobDriver> = (
  config: C,
  secret: ReadSecret,
) => BlobDriver

/** The pathname error; a driver throws it too for a pathname its backend cannot hold. */
export const invalidPathname = (pathname: unknown) =>
  new TypeError(`Invalid blob pathname ${JSON.stringify(String(pathname))}`)

/** The error from a driver that cannot sign a URL. */
export const presignUnavailable = (driver: string) =>
  new Error(`presign is not available on the ${driver} driver; use serve(event, pathname), or the s3 driver`)

/** A multipart step on an upload the backend does not hold for the pathname. */
export const uploadNotFound = () => createError({ status: 404, message: "Upload not found" })

/** A malformed upload step, or one storage refuses for what the client sent. */
export const invalidUpload = (cause?: unknown) =>
  createError({ status: 400, message: "Invalid upload request", ...(cause === undefined ? {} : { cause }) })

/** A stream of unknown length on `s3` and `cloudflare-r2` is written in parts of this size. */
export const PART_SIZE = 10 * 1024 * 1024

/**
 * The stream cut into `size`-byte parts (the last one shorter), each read before it is yielded, so at most one part is
 * held; a stream that ends inside the first part yields that one part.
 */
export async function* parts(stream: ReadableStream<Uint8Array>, size = PART_SIZE): AsyncGenerator<Uint8Array> {
  const reader = stream.getReader()
  let part = new Uint8Array(size)
  let filled = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      let at = 0
      while (at < value.length) {
        const take = Math.min(size - filled, value.length - at)
        part.set(value.subarray(at, at + take), filled)
        filled += take
        at += take
        if (filled === size) {
          yield part
          part = new Uint8Array(size)
          filled = 0
        }
      }
    }
  } finally {
    reader.releaseLock()
  }
  if (filled > 0) yield part.subarray(0, filled)
}

/** The first part and an iterator over the rest; `rest` is undefined when the stream fit in one part. */
export async function firstPart(
  stream: ReadableStream<Uint8Array>,
  size = PART_SIZE,
): Promise<{ first: Uint8Array; rest?: AsyncGenerator<Uint8Array> }> {
  const all = parts(stream, size)
  const first = await all.next()
  if (first.done) return { first: new Uint8Array(0) }
  if (first.value.length < size) {
    await all.return(undefined)
    return { first: first.value }
  }
  return { first: first.value, rest: all }
}

/** Pages through `items` sorted by `name`: those after `after`, at most `limit`. */
export function page<T extends { name: string }>(
  items: T[],
  after: string | undefined,
  limit: number,
): { items: T[]; hasMore: boolean } {
  const from = after === undefined ? 0 : items.findIndex((item) => item.name > after)
  const rest = from === -1 ? [] : items.slice(from)
  return { items: rest.slice(0, limit), hasMore: rest.length > limit }
}
