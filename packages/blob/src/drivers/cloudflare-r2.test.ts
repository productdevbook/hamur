import { expect, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { createHash } from "node:crypto"
import { createBlobStore } from "../runtime/store.ts"
import { createR2Driver, type R2Bucket, type R2Object } from "./cloudflare-r2.ts"
import { blobSuite } from "./suite.ts"

/**
 * An R2 bucket over a `Map`: `put` refuses a stream (its length is unknown), `get` takes one `range`, `list` honours
 * `limit`, `cursor`, `delimiter` and `include`, and multipart parts other than the last must be one size of at least 5 MiB.
 */
function fakeR2() {
  const objects = new Map<string, { bytes: Uint8Array; object: R2Object }>()
  const parts: number[] = []
  const uploads = new Map<
    string,
    { key: string; options: Parameters<R2Bucket["put"]>[2]; uploaded: Map<number, Uint8Array> }
  >()
  const store = (
    key: string,
    bytes: Uint8Array,
    options: { httpMetadata?: { contentType?: string }; customMetadata?: Record<string, string> } = {},
  ): R2Object => {
    const etag = createHash("md5").update(bytes).digest("hex")
    const object = {
      key,
      size: bytes.length,
      httpEtag: `"${etag}"`,
      uploaded: new Date(),
      httpMetadata: { ...options.httpMetadata },
      customMetadata: { ...options.customMetadata },
    }
    objects.set(key, { bytes, object })
    return object
  }
  const bucket: R2Bucket = {
    async head(key) {
      return objects.get(key)?.object ?? null
    },
    async get(key, options) {
      const found = objects.get(key)
      if (!found) return null
      if (options?.onlyIf && `"${options.onlyIf.etagMatches}"` !== found.object.httpEtag) return found.object
      const bytes = options?.range
        ? found.bytes.subarray(options.range.offset, options.range.offset + options.range.length)
        : found.bytes
      return {
        ...found.object,
        body: new Blob([bytes as Uint8Array<ArrayBuffer>]).stream(),
        arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer,
      }
    },
    async put(key, value, options) {
      if ((value as unknown) instanceof ReadableStream)
        throw new TypeError(
          "Provided readable stream must have a known length (request/response body or readable half of FixedLengthStream)",
        )
      const bytes = value instanceof Blob ? new Uint8Array(await value.arrayBuffer()) : value.slice()
      return store(key, bytes, options)
    },
    async createMultipartUpload(key, options) {
      const uploadId = `u${uploads.size + 1}`
      uploads.set(uploadId, { key, options, uploaded: new Map() })
      return bucket.resumeMultipartUpload(key, uploadId)
    },
    resumeMultipartUpload(key, uploadId) {
      const found = uploads.get(uploadId)
      const upload = () => {
        if (!found || found.key !== key || !uploads.has(uploadId))
          throw new Error("The specified multipart upload does not exist. (10024)")
        return found
      }
      const uploaded = found?.uploaded ?? new Map<number, Uint8Array>()
      const options = found?.options
      return {
        uploadId,
        async uploadPart(partNumber, value) {
          upload()
          uploaded.set(partNumber, value.slice())
          parts.push(value.length)
          return { partNumber, etag: `p${partNumber}` }
        },
        async complete(list) {
          upload()
          if (list.some(({ partNumber, etag }) => !uploaded.has(partNumber) || etag !== `p${partNumber}`))
            throw new Error("completeMultipartUpload: One or more of the specified parts could not be found. (10025)")
          uploads.delete(uploadId)
          const chunks = list.map(({ partNumber }) => uploaded.get(partNumber)!)
          const size = chunks[0]!.length
          if (chunks.slice(0, -1).some((chunk) => chunk.length !== size || chunk.length < 5 * 1024 * 1024))
            throw new Error("completeMultipartUpload: parts must be one size of at least 5 MiB")
          const bytes = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0))
          let at = 0
          for (const chunk of chunks) {
            bytes.set(chunk, at)
            at += chunk.length
          }
          return store(key, bytes, options)
        },
        async abort() {
          uploads.delete(uploadId)
        },
      }
    },
    async delete(keys) {
      for (const key of [keys].flat()) objects.delete(key)
    },
    async list(options = {}) {
      const prefix = options.prefix ?? ""
      const entries = new Map<string, boolean>()
      for (const key of [...objects.keys()].filter((name) => name.startsWith(prefix))) {
        const at = options.delimiter ? key.indexOf(options.delimiter, prefix.length) : -1
        entries.set(at === -1 ? key : key.slice(0, at + 1), at !== -1)
      }
      const sorted = [...entries.keys()].sort()
      const start = Number(options.cursor ?? 0)
      const limit = options.limit ?? 1000
      const page = sorted.slice(start, start + limit)
      const truncated = start + limit < sorted.length
      return {
        objects: page
          .filter((key) => !entries.get(key))
          .map((key) => {
            const { httpMetadata: _type, customMetadata: _metadata, ...object } = objects.get(key)!.object
            return object
          }),
        delimitedPrefixes: page.filter((key) => entries.get(key)),
        truncated,
        ...(truncated ? { cursor: String(start + limit) } : {}),
      }
    },
  }
  return { bucket, objects, parts, uploads }
}

const r2 = fakeR2()
let mount = 0

const r2Store = (binding = "BLOB") => {
  const driver = createR2Driver({ driver: "cloudflare-r2", binding: "BLOB", base: `t${++mount}/` }, async () => ({
    [binding]: r2.bucket,
  }))
  return createBlobStore(async () => driver)
}

blobSuite("cloudflare-r2", { make: async () => r2Store(), parts: () => r2.parts.splice(0) })

test("cloudflare-r2 stores the type in httpMetadata and the metadata in customMetadata under <base><pathname>", async () => {
  const blob = r2Store()
  await blob.put("a.svg", "<svg/>", { customMetadata: { k: "v" } })
  const key = [...r2.objects.keys()].find((name) => name.endsWith("/a.svg"))!
  expect(r2.objects.get(key)!.object).toMatchObject({
    httpMetadata: { contentType: "image/svg+xml" },
    customMetadata: { k: "v" },
  })
})

test("a missing binding names it and the wrangler key; outside Workers the driver names the binding that exists only in the deployed worker, asking again on each use", async () => {
  await expect(r2Store("OTHER").head("x")).rejects.toThrow(
    'The cloudflare-r2 blob driver found no R2 binding "BLOB" in env (blob.binding; declare it in r2_buckets of the wrangler config)',
  )
  const outside = createR2Driver({ driver: "cloudflare-r2", binding: "BLOB", base: "" })
  await expect(outside.head("x")).rejects.toThrow(
    'blob uses the cloudflare-r2 binding "BLOB", which exists only in the deployed worker',
  )
  let calls = 0
  const failing = createR2Driver(
    { driver: "cloudflare-r2", binding: "BLOB", base: "" },
    () => (calls++, Promise.reject(new Error("no env"))),
  )
  await expect(failing.head("x")).rejects.toThrow("no env")
  await expect(failing.head("x")).rejects.toThrow("no env")
  expect(calls).toBe(2)
})

test("presign is not available on cloudflare-r2", async () => {
  await expect(r2Store().presign("a.txt", { method: "PUT", contentType: "text/plain" })).rejects.toThrow(
    new Error("presign is not available on the cloudflare-r2 driver; use serve(event, pathname), or the s3 driver"),
  )
})

test("the multipart steps use R2's native upload: create, uploadPart and complete store the object with its type; abort drops the upload", async () => {
  const driver = createR2Driver({ driver: "cloudflare-r2", binding: "BLOB", base: "mp/" }, async () => ({
    BLOB: r2.bucket,
  }))
  const write = { contentType: "text/plain", customMetadata: { k: "v" } }
  const uploadId = await driver.multipart.create("a.txt", write)
  const parts = [
    { partNumber: 1, etag: await driver.multipart.uploadPart("a.txt", uploadId, 1, new Uint8Array(5 * 1024 * 1024)) },
    { partNumber: 2, etag: await driver.multipart.uploadPart("a.txt", uploadId, 2, new Uint8Array(3)) },
  ]
  expect(await driver.multipart.complete("a.txt", uploadId, parts)).toMatchObject({
    pathname: "a.txt",
    size: 5 * 1024 * 1024 + 3,
    contentType: "text/plain",
    customMetadata: { k: "v" },
  })
  const dropped = await driver.multipart.create("b.txt", write)
  await driver.multipart.abort("b.txt", dropped)
  expect(r2.uploads.has(dropped)).toBe(false)
  await expect(driver.multipart.uploadPart("b.txt", dropped, 1, new Uint8Array(1))).rejects.toMatchObject({
    status: 404,
    message: "Upload not found",
  })
  await expect(driver.multipart.complete("b.txt", dropped, [{ partNumber: 1, etag: "p1" }])).rejects.toMatchObject({
    status: 404,
    message: "Upload not found",
  })
  expect(await driver.multipart.abort("b.txt", dropped)).toBeUndefined()
  const wrong = await driver.multipart.create("c.txt", write)
  await driver.multipart.uploadPart("c.txt", wrong, 1, new Uint8Array(1))
  await expect(driver.multipart.complete("c.txt", wrong, [{ partNumber: 1, etag: "nope" }])).rejects.toMatchObject({
    status: 400,
    message: "Invalid upload request",
  })
})

test("a binding that is not in env throws when the driver first runs", async () => {
  const driver = createR2Driver({ driver: "cloudflare-r2", binding: "BLOB", base: "" }, async () => ({}))
  await expect(driver.head("x")).rejects.toThrow(
    diagnostic(
      {
        code: "HAMUR_E5209",
        message:
          'The cloudflare-r2 blob driver found no R2 binding "BLOB" in env (blob.binding; declare it in r2_buckets of the wrangler config)',
      },
      {},
    ),
  )
})
