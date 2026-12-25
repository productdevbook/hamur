import { useLogger } from "hamur/server"
import { DiagnosticError } from "hamur/server/internal"
import { createHash, randomUUID } from "node:crypto"
import { openAsBlob } from "node:fs"
import { mkdir, open, readdir, readFile, rename, rm, stat, writeFile, type FileHandle } from "node:fs/promises"
import { dirname, join, resolve, sep } from "node:path"
import {
  invalidPathname,
  invalidUpload,
  page,
  presignUnavailable,
  uploadNotFound,
  type OpenDriver,
} from "../runtime/driver.ts"
import type { BlobDriver, BlobListItem, BlobObject, BlobUploadedPart, BlobWrite, ResolvedBlobDriver } from "../types.ts"
import { HAMUR_E5214 } from "../diagnostics/HAMUR_E5214.ts"
import { writeWhole } from "./write-whole.ts"

interface Meta {
  /** The name of the object file this metadata describes; an object file is never written again after it is named. */
  id: string
  contentType: string
  size: number
  etag: string
  uploadedAt: string
  customMetadata: Record<string, string>
}

/** What `<base>/multipart/<uploadId>/upload.json` holds: what `complete` writes, and the pathname the upload is for. */
interface UploadRecord extends BlobWrite {
  pathname: string
}

const META = ".json"
const UPLOAD_ID = /^[0-9a-f]{32}$/
/** An upload folder this old is dropped at the next `create`. */
const STALE_UPLOAD_MS = 24 * 60 * 60 * 1000
/** An encoded segment longer than this would push a file name past the 255 bytes of common file systems. */
const MAX_SEGMENT = 200
const CHUNK = 64 * 1024

const encodeSegment = (segment: string) => encodeURIComponent(segment).replace(/\./g, "%2E").replace(/\*/g, "%2A")

const isMissing = (error: unknown) => ["ENOENT", "ENOTDIR"].includes((error as NodeJS.ErrnoException)?.code ?? "")

const toCursor = (name: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(name)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")

function fromCursor(cursor: string): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(atob(cursor.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0)),
    )
  } catch {
    throw new DiagnosticError(HAMUR_E5214, { cursor: JSON.stringify(cursor) })
  }
}

/** The ETag of `put`: the size in hex and the first 16 hex of the SHA-256. */
const etagOf = (size: number, hash: ReturnType<typeof createHash>) =>
  `"${size.toString(16)}-${hash.digest("hex").slice(0, 16)}"`

const objectOf = (pathname: string, meta: Meta): BlobObject => ({
  pathname,
  contentType: meta.contentType,
  size: meta.size,
  etag: meta.etag,
  uploadedAt: new Date(meta.uploadedAt),
  customMetadata: meta.customMetadata,
})

/** The bytes `[start, end]` of an open file as a stream; the handle closes at the end or on cancel. */
function streamOf(handle: FileHandle, start: number, end: number): ReadableStream<Uint8Array> {
  let position = start
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const length = Math.min(CHUNK, end + 1 - position)
      if (length <= 0) {
        await handle.close()
        return controller.close()
      }
      const { bytesRead, buffer } = await handle.read(new Uint8Array(length), 0, length, position)
      if (bytesRead === 0) {
        await handle.close()
        return controller.close()
      }
      position += bytesRead
      controller.enqueue(buffer.subarray(0, bytesRead))
    },
    async cancel() {
      await handle.close()
    },
  })
}

/**
 * The metadata of a pathname at `<base>/meta/<pathname>.json` names its object file
 * `<base>/objects/<pathname>.<id>.data`, each segment percent-encoded with `.` too. A put streams the bytes to a temporary
 * file, renames it to a new id, then renames a temporary metadata file over the old one, and only then removes the object
 * file the old metadata named: a reader sees the old pair or the new pair, never a mix, and an object file it opened keeps
 * its bytes. Commits to one pathname run one at a time in the process, so a put that loses a race removes nothing it
 * should keep and leaves nothing behind; processes sharing one `base` can still leave an unread object file.
 */
export const openFsDriver: OpenDriver<Extract<ResolvedBlobDriver, { driver: "fs" }>> = (config) => {
  const base = resolve(config.base)
  const objects = join(base, "objects")
  const metas = join(base, "meta")
  const temp = join(base, "tmp")
  const fileIn = (root: string, pathname: string, suffix: string) => {
    const segments = pathname.split("/").map(encodeSegment)
    if (segments.some((segment) => segment.length > MAX_SEGMENT)) throw invalidPathname(pathname)
    const file = `${join(root, ...segments)}${suffix}`
    if (!file.startsWith(root + sep)) throw invalidPathname(pathname)
    return file
  }
  const objectFile = (pathname: string, id: string) => fileIn(objects, pathname, `.${id}.data`)
  const metaFile = (pathname: string) => fileIn(metas, pathname, META)

  async function readMeta(pathname: string): Promise<Meta | undefined> {
    try {
      return JSON.parse(await readFile(metaFile(pathname), "utf8")) as Meta
    } catch (error) {
      if (isMissing(error)) return undefined
      throw error
    }
  }

  async function acquire<T>(
    pathname: string,
    read: (file: string, meta: Meta) => Promise<T | undefined>,
    exhausted?: T,
  ): Promise<T | undefined> {
    for (let tries = 0; tries < 3; tries++) {
      const meta = await readMeta(pathname)
      if (!meta) return undefined
      try {
        const value = await read(objectFile(pathname, meta.id), meta)
        if (value !== undefined) return value
      } catch (error) {
        if (!isMissing(error)) throw error
      }
    }
    return exhausted
  }

  let warned = false
  const leftovers = new Map<string, boolean>()
  async function cleanup(file: string, recursive: boolean) {
    try {
      await rm(file, { recursive, force: true })
    } catch {
      if (!warned) {
        warned = true
        useLogger().child({ name: "blob" }).warn("The file store could not remove old blob data after publication")
      }
      if (leftovers.size < 100) leftovers.set(file, recursive)
    }
  }

  async function pathnames(): Promise<string[]> {
    let names: string[]
    try {
      names = (await readdir(metas, { recursive: true })) as string[]
    } catch (error) {
      if (isMissing(error)) return []
      throw error
    }
    const found: string[] = []
    for (const name of names) {
      if (!name.endsWith(META)) continue
      try {
        found.push(name.slice(0, -META.length).split(sep).map(decodeURIComponent).join("/"))
      } catch {}
    }
    return found.sort()
  }

  async function withTemp(publish: (file: string) => Promise<void>): Promise<void> {
    await mkdir(temp, { recursive: true })
    const file = join(temp, randomUUID())
    try {
      await publish(file)
    } catch (error) {
      await rm(file, { force: true }).catch(() => {})
      throw error
    }
  }

  const commits = new Map<string, Promise<void>>()

  /** Runs the commits of one metadata file one after another, so each removes the object file the one before it named. */
  async function commit(metaPath: string, step: () => Promise<void>): Promise<void> {
    const before = commits.get(metaPath) ?? Promise.resolve()
    const done = before.then(step)
    const settled = done.catch(() => {})
    commits.set(metaPath, settled)
    try {
      await done
    } finally {
      if (commits.get(metaPath) === settled) commits.delete(metaPath)
    }
  }

  async function moveInto(from: string, to: string): Promise<void> {
    await mkdir(dirname(to), { recursive: true })
    await rename(from, to)
  }

  const uploads = join(base, "multipart")

  /** The folder of an upload held for `pathname`; any other id, or one held for another pathname, is not found. */
  async function uploadFolder(pathname: string, uploadId: string): Promise<{ folder: string; record: UploadRecord }> {
    if (!UPLOAD_ID.test(uploadId)) throw uploadNotFound()
    const folder = join(uploads, uploadId)
    let record: UploadRecord
    try {
      record = JSON.parse(await readFile(join(folder, "upload.json"), "utf8")) as UploadRecord
    } catch (error) {
      if (isMissing(error)) throw uploadNotFound()
      throw error
    }
    if (record.pathname !== pathname) throw uploadNotFound()
    return { folder, record }
  }

  async function dropStaleUploads(): Promise<void> {
    let names: string[]
    try {
      names = await readdir(uploads)
    } catch (error) {
      if (isMissing(error)) return
      throw error
    }
    const before = Date.now() - STALE_UPLOAD_MS
    for (const name of names) {
      const folder = join(uploads, name)
      const changed = await stat(folder).then(
        (info) => info.mtimeMs,
        () => undefined,
      )
      if (changed !== undefined && changed < before) await rm(folder, { recursive: true, force: true })
    }
  }

  /** The listed part files one after another, each hashed as it is read; a missing part, or one whose ETag is not the listed one, fails the stream. */
  function joinedParts(folder: string, parts: BlobUploadedPart[]): ReadableStream<Uint8Array> {
    let at = 0
    let current: { handle: FileHandle; hash: ReturnType<typeof createHash>; size: number; etag: string } | undefined
    return new ReadableStream<Uint8Array>({
      async pull(controller) {
        while (true) {
          if (!current) {
            const part = parts[at++]
            if (!part) return controller.close()
            let handle: FileHandle
            try {
              handle = await open(join(folder, String(part.partNumber)), "r")
            } catch (error) {
              if (isMissing(error)) throw invalidUpload()
              throw error
            }
            current = { handle, hash: createHash("sha256"), size: 0, etag: part.etag }
          }
          const { bytesRead, buffer } = await current.handle.read(new Uint8Array(CHUNK), 0, CHUNK, null)
          if (bytesRead > 0) {
            const chunk = buffer.subarray(0, bytesRead)
            current.hash.update(chunk)
            current.size += bytesRead
            return controller.enqueue(chunk)
          }
          await current.handle.close()
          const matches = etagOf(current.size, current.hash) === current.etag
          current = undefined
          if (!matches) throw invalidUpload()
        }
      },
      async cancel() {
        await current?.handle.close()
      },
    })
  }

  const driver: BlobDriver = {
    name: "fs",
    async put(pathname, body, write) {
      const metaPath = metaFile(pathname)
      const id = randomUUID().replace(/-/g, "")
      const target = objectFile(pathname, id)
      const hash = createHash("sha256")
      let size = 0
      await withTemp(async (file) => {
        const handle = await open(file, "w")
        try {
          const stream =
            body instanceof Uint8Array
              ? new Blob([body as Uint8Array<ArrayBuffer>]).stream()
              : body instanceof Blob
                ? body.stream()
                : body
          for await (const chunk of stream as ReadableStream<Uint8Array>) {
            hash.update(chunk)
            size += chunk.length
            await writeWhole(handle, chunk)
          }
        } finally {
          await handle.close()
        }
        await moveInto(file, target)
      })
      const meta: Meta = {
        id,
        contentType: write.contentType,
        size,
        etag: etagOf(size, hash),
        uploadedAt: new Date().toISOString(),
        customMetadata: write.customMetadata,
      }
      await commit(metaPath, async () => {
        const previous = await readMeta(pathname).catch(() => undefined)
        try {
          await withTemp(async (file) => {
            await writeFile(file, JSON.stringify(meta))
            await moveInto(file, metaPath)
          })
        } catch (error) {
          // Only the metadata rename publishes the new object.
          await rm(target, { force: true }).catch(() => {})
          throw error
        }
        const retry = leftovers.entries().next().value
        if (retry) {
          leftovers.delete(retry[0])
          await cleanup(...retry)
        }
        if (previous && previous.id !== id) await cleanup(objectFile(pathname, previous.id), false)
      })
      return objectOf(pathname, meta)
    },
    get(pathname) {
      return acquire<Blob>(pathname, async (file, meta) => {
        if (typeof Bun === "undefined") return openAsBlob(file, { type: meta.contentType })
        const blob = Bun.file(file, { type: meta.contentType })
        return (await blob.exists()) ? blob : undefined
      })
    },
    async head(pathname) {
      const meta = await readMeta(pathname)
      return meta && objectOf(pathname, meta)
    },
    async list({ prefix, limit, cursor, folded }) {
      const entries: { name: string; folder: boolean }[] = []
      for (const pathname of await pathnames()) {
        if (!pathname.startsWith(prefix)) continue
        const slash = folded ? pathname.indexOf("/", prefix.length) : -1
        const name = slash === -1 ? pathname : pathname.slice(0, slash + 1)
        if (entries.at(-1)?.name !== name) entries.push({ name, folder: slash !== -1 })
      }
      const { items, hasMore } = page(entries, cursor === undefined ? undefined : fromCursor(cursor), limit)
      const blobs: BlobListItem[] = []
      for (const item of items) {
        if (item.folder) continue
        const meta = await readMeta(item.name)
        if (meta)
          blobs.push({ pathname: item.name, size: meta.size, etag: meta.etag, uploadedAt: new Date(meta.uploadedAt) })
      }
      return {
        blobs,
        hasMore,
        ...(hasMore ? { cursor: toCursor(items.at(-1)!.name) } : {}),
        ...(folded ? { folders: items.filter((item) => item.folder).map((item) => item.name) } : {}),
      }
    },
    async delete(paths) {
      for (const pathname of paths)
        await commit(metaFile(pathname), async () => {
          const meta = await readMeta(pathname)
          if (!meta) return
          // The metadata alone names the object file, so it stays until a delete that failed is tried again.
          await rm(objectFile(pathname, meta.id), { force: true })
          await rm(metaFile(pathname), { force: true })
        })
    },
    open(pathname, etag, range) {
      return acquire<ReadableStream<Uint8Array> | "changed">(
        pathname,
        async (file, meta) => {
          if (meta.etag !== etag) return "changed"
          return streamOf(await open(file, "r"), range?.start ?? 0, range?.end ?? meta.size - 1)
        },
        "changed",
      )
    },
    async presign() {
      throw presignUnavailable("fs")
    },
    multipart: {
      async create(pathname, write) {
        fileIn(objects, pathname, "")
        await dropStaleUploads()
        const uploadId = randomUUID().replace(/-/g, "")
        const folder = join(uploads, uploadId)
        await mkdir(folder, { recursive: true })
        const record: UploadRecord = { pathname, ...write }
        try {
          await writeFile(join(folder, "upload.json"), JSON.stringify(record))
        } catch (error) {
          await rm(folder, { recursive: true, force: true }).catch(() => {})
          throw error
        }
        return uploadId
      },
      async uploadPart(pathname, uploadId, partNumber, body) {
        const { folder } = await uploadFolder(pathname, uploadId)
        await withTemp(async (file) => {
          await writeFile(file, body)
          await rename(file, join(folder, String(partNumber)))
        })
        return etagOf(body.length, createHash("sha256").update(body))
      },
      async complete(pathname, uploadId, parts) {
        const { folder, record } = await uploadFolder(pathname, uploadId)
        const stored = await driver.put(pathname, joinedParts(folder, parts), {
          contentType: record.contentType,
          customMetadata: record.customMetadata,
        })
        await cleanup(folder, true)
        return stored
      },
      async abort(pathname, uploadId) {
        const found = await uploadFolder(pathname, uploadId).catch(() => undefined)
        if (found) await rm(found.folder, { recursive: true, force: true })
      },
    },
  }
  return driver
}

export default openFsDriver
