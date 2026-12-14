import { DiagnosticError } from "hamur/server/internal"
import { outsideWorker } from "hamur/server"
import { firstPart, invalidUpload, presignUnavailable, uploadNotFound, type OpenDriver } from "../runtime/driver.ts"
import type { BlobDriver, BlobObject, BlobWrite, ResolvedBlobDriver } from "../types.ts"
import { HAMUR_E5209 } from "../diagnostics/HAMUR_E5209.ts"

/** The part of an R2 object the driver reads. */
export interface R2Object {
  key: string
  size: number
  httpEtag: string
  uploaded: Date
  httpMetadata?: { contentType?: string }
  customMetadata?: Record<string, string>
}

interface R2ObjectBody extends R2Object {
  body: ReadableStream<Uint8Array>
  arrayBuffer(): Promise<ArrayBuffer>
}

interface R2PutOptions {
  httpMetadata?: { contentType?: string }
  customMetadata?: Record<string, string>
}

interface R2MultipartUpload {
  readonly uploadId: string
  uploadPart(partNumber: number, value: Uint8Array): Promise<{ partNumber: number; etag: string }>
  complete(parts: { partNumber: number; etag: string }[]): Promise<R2Object>
  abort(): Promise<void>
}

/** The part of an R2 bucket binding the driver uses. */
export interface R2Bucket {
  head(key: string): Promise<R2Object | null>
  /** With `onlyIf` not met, the object without a `body`. */
  get(
    key: string,
    options?: { onlyIf?: { etagMatches: string }; range?: { offset: number; length: number } },
  ): Promise<R2ObjectBody | R2Object | null>
  put(key: string, value: Uint8Array | Blob, options?: R2PutOptions): Promise<R2Object | null>
  createMultipartUpload(key: string, options?: R2PutOptions): Promise<R2MultipartUpload>
  resumeMultipartUpload(key: string, uploadId: string): R2MultipartUpload
  delete(keys: string | string[]): Promise<void>
  list(options?: {
    prefix?: string
    cursor?: string
    limit?: number
    delimiter?: string
  }): Promise<{ objects: R2Object[]; truncated: boolean; cursor?: string; delimitedPrefixes?: string[] }>
}

type R2Config = Extract<ResolvedBlobDriver, { driver: "cloudflare-r2" }>

/** R2's error for an upload it does not hold (code 10024). */
const isMissingUpload = (error: unknown) => /\(10024\)|does not exist/i.test(String((error as Error)?.message))
/** R2's errors for a part list it refuses: an unknown part or ETag, a part too small, parts out of order. */
const isRefusedParts = (error: unknown) => /\bpart|etag/i.test(String((error as Error)?.message))

/** R2 deletes at most 1000 keys in one call. */
const DELETE_BATCH = 1000

/** `env` of `cloudflare:workers`, imported at first use through a specifier the bundler leaves alone; on Bun (`hamur task run --prod`) the error names the binding and, in a task, `tasks.http`. */
async function workersEnv(binding: string): Promise<Record<string, unknown>> {
  const specifier = "cloudflare:workers"
  try {
    return ((await import(specifier)) as { env: Record<string, unknown> }).env
  } catch {
    return outsideWorker(`blob uses the cloudflare-r2 binding ${JSON.stringify(binding)}`)
  }
}

/**
 * One object per pathname at `<base><pathname>` in the bucket `env[binding]`, its type in `httpMetadata` and its
 * metadata in `customMetadata`. A stream that does not end within 10 MiB is written as a multipart upload in 10 MiB parts
 * (`put` needs a known length).
 */
export function createR2Driver(
  config: R2Config,
  env: () => Promise<Record<string, unknown>> = () => workersEnv(config.binding),
): BlobDriver {
  const { base, binding } = config
  let resolved: Promise<R2Bucket> | undefined
  const bucket = () =>
    (resolved ??= env()
      .then((values) => {
        const found = values[binding] as R2Bucket | undefined
        if (!found || typeof found.get !== "function" || typeof found.createMultipartUpload !== "function") {
          throw new DiagnosticError(HAMUR_E5209, {
            text: `The cloudflare-r2 blob driver found no R2 binding "${binding}" in env (blob.binding; declare it in r2_buckets of the wrangler config)`,
          })
        }
        return found
      })
      .catch((error: unknown) => {
        // A failed lookup is not kept, so the error of a later use names the task that met it.
        resolved = undefined
        throw error
      }))

  const objectOf = (object: R2Object): BlobObject => ({
    pathname: object.key.slice(base.length),
    contentType: object.httpMetadata?.contentType ?? "application/octet-stream",
    size: object.size,
    etag: object.httpEtag,
    uploadedAt: new Date(object.uploaded),
    customMetadata: { ...object.customMetadata },
  })

  const options = (write: BlobWrite): R2PutOptions => ({
    httpMetadata: { contentType: write.contentType },
    customMetadata: write.customMetadata,
  })

  async function putParts(
    key: string,
    first: Uint8Array,
    rest: AsyncGenerator<Uint8Array>,
    write: BlobWrite,
  ): Promise<R2Object> {
    const upload = await (await bucket()).createMultipartUpload(key, options(write))
    const uploaded: { partNumber: number; etag: string }[] = []
    try {
      let part: Uint8Array | undefined = first
      while (part) {
        uploaded.push(await upload.uploadPart(uploaded.length + 1, part))
        const next = await rest.next()
        part = next.done ? undefined : next.value
      }
      return await upload.complete(uploaded)
    } catch (error) {
      await upload.abort().catch(() => {})
      throw error
    }
  }

  const resumed = async (pathname: string, uploadId: string) =>
    (await bucket()).resumeMultipartUpload(`${base}${pathname}`, uploadId)
  const notFound = (error: unknown): never => {
    throw isMissingUpload(error) ? uploadNotFound() : error
  }

  return {
    name: "cloudflare-r2",
    async put(pathname, body, write) {
      const key = `${base}${pathname}`
      let stored: R2Object | null
      if (body instanceof ReadableStream) {
        const { first, rest } = await firstPart(body)
        stored = rest ? await putParts(key, first, rest, write) : await (await bucket()).put(key, first, options(write))
      } else {
        stored = await (await bucket()).put(key, body, options(write))
      }
      if (!stored) throw new Error(`R2 put of "${key}" stored nothing`)
      return objectOf(stored)
    },
    async get(pathname) {
      const object = await (await bucket()).get(`${base}${pathname}`)
      if (!object || !("arrayBuffer" in object)) return undefined
      return new Blob([await object.arrayBuffer()], {
        type: object.httpMetadata?.contentType ?? "application/octet-stream",
      })
    },
    async head(pathname) {
      const object = await (await bucket()).head(`${base}${pathname}`)
      return object ? objectOf(object) : undefined
    },
    async list({ prefix, limit, cursor, folded }) {
      const page = await (
        await bucket()
      ).list({
        prefix: `${base}${prefix}`,
        limit,
        ...(cursor ? { cursor } : {}),
        ...(folded ? { delimiter: "/" } : {}),
      })
      const next = page.truncated ? page.cursor : undefined
      return {
        blobs: page.objects.map((object) => ({
          pathname: object.key.slice(base.length),
          size: object.size,
          etag: object.httpEtag,
          uploadedAt: new Date(object.uploaded),
        })),
        hasMore: next !== undefined,
        ...(next ? { cursor: next } : {}),
        ...(folded ? { folders: (page.delimitedPrefixes ?? []).map((name) => name.slice(base.length)) } : {}),
      }
    },
    async delete(paths) {
      const keys = paths.map((pathname) => `${base}${pathname}`)
      for (let at = 0; at < keys.length; at += DELETE_BATCH)
        await (await bucket()).delete(keys.slice(at, at + DELETE_BATCH))
    },
    async open(pathname, etag, range) {
      const object = await (
        await bucket()
      ).get(`${base}${pathname}`, {
        onlyIf: { etagMatches: etag.replace(/^"|"$/g, "") },
        ...(range ? { range: { offset: range.start, length: range.end - range.start + 1 } } : {}),
      })
      if (!object) return undefined
      return "body" in object ? object.body : "changed"
    },
    async presign() {
      throw presignUnavailable("cloudflare-r2")
    },
    multipart: {
      async create(pathname, write) {
        return (await (await bucket()).createMultipartUpload(`${base}${pathname}`, options(write))).uploadId
      },
      async uploadPart(pathname, uploadId, partNumber, body) {
        return (await (await resumed(pathname, uploadId)).uploadPart(partNumber, body).catch(notFound)).etag
      },
      async complete(pathname, uploadId, parts) {
        const stored = await (await resumed(pathname, uploadId)).complete(parts).catch((error: unknown) => {
          if (isMissingUpload(error)) throw uploadNotFound()
          throw isRefusedParts(error) ? invalidUpload(error) : error
        })
        return objectOf(stored)
      },
      async abort(pathname, uploadId) {
        await (await resumed(pathname, uploadId)).abort().catch((error: unknown) => {
          if (!isMissingUpload(error)) throw error
        })
      },
    },
  }
}

export const openR2Driver: OpenDriver<R2Config> = (config) => createR2Driver(config)

export default openR2Driver
