import type { BlobObject } from "../types.ts"

export interface MultipartUploadClientOptions {
  /** Bytes per part, 5 MiB to 5 GiB (S3's limits); the last part may be smaller. Default 10 MiB. */
  partSize?: number
  /** Parts in flight at once, default 1. */
  concurrency?: number
}

export interface MultipartFileOptions {
  /** The name sent at `create`, default the file's name; the handler maps it to the stored pathname. */
  pathname?: string
  /** Called after each part is stored: the bytes of the stored parts, and the file's size. */
  onProgress?: (sent: number, total: number) => void
}

export interface MultipartUpload {
  completed: Promise<BlobObject>
  /**
   * Before `complete` is sent: stops the parts in flight, removes the upload's stored parts, and `completed` rejects with an
   * `AbortError`. Once `complete` is sent the upload is no longer stopped: it resolves when `completed` settles. It never rejects.
   */
  abort(): Promise<void>
}

const MiB = 1024 * 1024
const MIN_PART_SIZE = 5 * MiB
const MAX_PART_SIZE = 5 * 1024 * MiB
const MAX_PARTS = 10_000

interface Created {
  pathname: string
  uploadId: string
  partSize: number
  direct?: boolean
}

/** An answer that is not 2xx as an `Error` with its `status` and, from Hamur's error body, its `message`. */
async function failure(response: Response): Promise<Error> {
  const text = await response.text().catch(() => "")
  let message = `${response.status} ${response.statusText}`.trim()
  try {
    const body = JSON.parse(text) as { message?: unknown }
    if (typeof body.message === "string" && body.message) message = body.message
  } catch {}
  return Object.assign(new Error(message), { status: response.status })
}

async function answer<T>(response: Response): Promise<T> {
  if (!response.ok) throw await failure(response)
  return (await response.json()) as T
}

const json = (method: string, body: unknown, signal?: AbortSignal): RequestInit => ({
  method,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
  ...(signal ? { signal } : {}),
})

/** A network failure or a 5xx may pass on a second try; a 4xx is the request's own fault. */
const retryable = (error: unknown) => {
  const status = (error as { status?: unknown }).status
  return typeof status !== "number" || status >= 500
}

/**
 * Uploads a file in parts through the steps of `handleMultipartUpload` at `url` (`<url>/create`, `<url>/upload`,
 * `<url>/complete`, `<url>/abort`); when the handler answers a part with a storage URL, the part goes there. A part that
 * fails on the network or with a 5xx is sent once more, then the upload is aborted. Plain `fetch`, no UI library: the same in
 * every adapter.
 */
export function useMultipartUpload(
  url: string,
  options: MultipartUploadClientOptions = {},
): (file: File, fileOptions?: MultipartFileOptions) => MultipartUpload {
  const { partSize = 10 * MiB, concurrency = 1 } = options
  if (!Number.isSafeInteger(partSize) || partSize < MIN_PART_SIZE || partSize > MAX_PART_SIZE) {
    throw new RangeError(
      `useMultipartUpload partSize must be a whole number of bytes from 5 MiB to 5 GiB (got ${partSize})`,
    )
  }
  if (!Number.isSafeInteger(concurrency) || concurrency < 1)
    throw new RangeError(`useMultipartUpload concurrency must be a whole number from 1 (got ${concurrency})`)
  const base = url.replace(/\/+$/, "")
  const stepUrl = (step: string, query?: Record<string, string>) =>
    `${base}/${step}${query ? `?${new URLSearchParams(query)}` : ""}`

  return (file, fileOptions = {}) => {
    const controller = new AbortController()
    const { signal } = controller
    let created: Promise<Created> | undefined
    let aborting: Promise<void> | undefined
    let completing = false

    const removeUpload = async () => {
      const session = await created?.catch(() => undefined)
      if (!session) return
      const response = await fetch(stepUrl("abort", { pathname: session.pathname, uploadId: session.uploadId }), {
        method: "DELETE",
      })
      await response.body?.cancel()
    }

    const sendPart = async (session: Created, partNumber: number, part: Blob): Promise<string> => {
      const target = { pathname: session.pathname, uploadId: session.uploadId }
      if (!session.direct) {
        const sent = await fetch(stepUrl("upload", { ...target, partNumber: String(partNumber) }), {
          method: "PUT",
          body: part,
          signal,
        })
        return (await answer<{ etag: string }>(sent)).etag
      }
      const { url: partUrl } = await answer<{ url: string }>(
        await fetch(stepUrl("upload"), json("POST", { ...target, partNumber, size: part.size }, signal)),
      )
      const stored = await fetch(partUrl, { method: "PUT", body: part, signal })
      if (!stored.ok) throw await failure(stored)
      await stored.body?.cancel()
      const etag = stored.headers.get("etag")
      if (!etag)
        throw new Error(
          `Storage answered part ${partNumber} without a readable ETag; expose ETag in the bucket's CORS rules`,
        )
      return etag
    }

    const run = async (): Promise<BlobObject> => {
      const parts = Math.max(1, Math.ceil(file.size / partSize))
      if (parts > MAX_PARTS)
        throw new RangeError(
          `A file of ${file.size} bytes needs more than ${MAX_PARTS} parts of ${partSize} bytes; raise partSize`,
        )
      created = fetch(
        stepUrl("create"),
        json("POST", {
          pathname: fileOptions.pathname ?? file.name,
          ...(file.type ? { contentType: file.type } : {}),
          size: file.size,
          partSize,
        }),
      ).then((response) => answer<Created>(response))
      const session = await created
      signal.throwIfAborted()
      const size = session.partSize
      const count = Math.max(1, Math.ceil(file.size / size))
      const etags: string[] = new Array(count)
      let next = 0
      let sent = 0
      const worker = async () => {
        while (next < count) {
          const partNumber = ++next
          const part = file.slice((partNumber - 1) * size, Math.min(file.size, partNumber * size))
          etags[partNumber - 1] = await sendPart(session, partNumber, part).catch((error: unknown) => {
            if (signal.aborted || !retryable(error)) throw error
            return sendPart(session, partNumber, part)
          })
          sent += part.size
          fileOptions.onProgress?.(sent, file.size)
        }
      }
      try {
        await Promise.all(Array.from({ length: Math.min(concurrency, count) }, worker))
      } catch (error) {
        controller.abort()
        throw error
      }
      signal.throwIfAborted()
      completing = true
      const body = {
        pathname: session.pathname,
        uploadId: session.uploadId,
        parts: etags.map((etag, at) => ({ partNumber: at + 1, etag })),
      }
      const object = await answer<BlobObject>(await fetch(stepUrl("complete"), json("POST", body)))
      return { ...object, uploadedAt: new Date(object.uploadedAt) }
    }

    const completed = run().catch(async (error: unknown) => {
      if (aborting) {
        await aborting
        throw new DOMException("The upload was aborted", "AbortError")
      }
      if (!completing) await (aborting = removeUpload().catch(() => undefined))
      throw error
    })

    return {
      completed,
      abort() {
        if (completing) {
          return completed.then(
            () => undefined,
            () => undefined,
          )
        }
        if (!aborting) {
          aborting = removeUpload().catch(() => undefined)
          controller.abort()
        }
        return aborting
      },
    }
  }
}
