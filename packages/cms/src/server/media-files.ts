import type { BlobStore } from "@hamur/blob"
import type { Database } from "@hamur/db"
import type { ImageBlobAnswer } from "@hamur/image"
import { createError, readBodyStream, signURL, verifySignedURL, type HamurEvent } from "hamur/server"
import { extensionOf, showsInline } from "./media-type.ts"
import { MEDIA_ROUTE, mediaFileName, type MediaUrls } from "./media-url.ts"
import { servedMedia, stagedUpload, UPLOAD_TTL, type StagedUpload } from "./media.ts"

export interface MediaFiles {
  db(tenant: string): Database
  store(): BlobStore
  tenant(event: HamurEvent): string
  urls(): MediaUrls
  /** `app.baseURL`. */
  baseURL: string
  /** Whether the blob driver signs upload URLs of its own; without one the CMS's route takes the bytes. */
  presigns: boolean
}

const IMMUTABLE = "public, max-age=31536000, immutable"

const notFound = () => createError({ status: 404, message: "Blob not found" })

const wrongSize = (bytes: number) => createError({ status: 400, message: `This upload takes ${bytes} bytes` })

const purposeOf = ({ tenant, id, key, type, bytes }: StagedUpload) =>
  `cms-upload:${JSON.stringify([tenant, id, key, type, bytes])}`

/** What the last segment of the request's path names. */
const askedBy = (event: HamurEvent) => mediaFileName(event.url.pathname.split("/").at(-1)!)

/** `attachment` with the file's own name, both forms of it (RFC 6266 §4.3). */
function attachment(name: string): string {
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)
  return `attachment; filename="${name.replace(/[^\x20-\x7e]|["\\%]/g, "_")}"; filename*=UTF-8''${encoded}`
}

/** Fails an upload that ends before its `bytes`, which no `content-length` announced. */
function whole(bytes: number): TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>> {
  let sent = 0
  return new TransformStream({
    transform(chunk, controller) {
      sent += chunk.length
      controller.enqueue(chunk)
    },
    flush() {
      if (sent < bytes) throw wrongSize(bytes)
    },
  })
}

/** What answers the bytes of the media library: the route of its files, the uploads of a driver that signs none, and the image endpoint's store. */
export function createMediaFiles({ db, store, tenant, urls, baseURL, presigns }: MediaFiles) {
  return {
    /** The URL the bytes of an upload are sent to: the bucket's own, else the CMS's, each signed for one path, type and size. */
    async uploadURL(upload: StagedUpload): Promise<string> {
      const { id, key, type, bytes } = upload
      if (presigns)
        return store().presign(key, { method: "PUT", contentType: type, contentLength: bytes, expiresIn: UPLOAD_TTL })
      return signURL(`${baseURL.replace(/\/+$/, "")}${MEDIA_ROUTE}${id}`, {
        ttl: UPLOAD_TTL,
        purpose: purposeOf(upload),
      })
    },

    /**
     * `GET /_hamur/cms/media/<id>.<version>.<ext>`: the file as it is stored, kept for good since a replace has another version.
     * An earlier version and the `<id>` alone send to the current one. The extension is the type's own or `raw`, each for every file,
     * since a limit of the image endpoint may change. Anything a visitor of the site may not read is the 404 of a missing blob.
     */
    async answer(event: HamurEvent): Promise<Response> {
      const { id, version = 0, extension } = askedBy(event) ?? {}
      const site = tenant(event)
      const file = id === undefined ? undefined : await servedMedia(db(site), site, id)
      if (!file || version > file.version) throw notFound()
      if (version < file.version)
        return new Response(null, {
          status: 302,
          headers: { location: urls().url(file), "cache-control": "no-store" },
        })
      if (extension !== "raw" && extension !== extensionOf(file.type)) throw notFound()
      const response = await store().serve(event, file.key, { cacheControl: IMMUTABLE })
      if (!showsInline(file.type)) response.headers.set("content-disposition", attachment(file.name))
      return response
    },

    /**
     * `PUT /_hamur/cms/media/<id>`: the bytes of one upload, whose signed URL names the site, the path, the type and the size. `refuse`
     * throws when the site takes no write any more: it runs once the bytes are there, which then go again.
     */
    async receive(event: HamurEvent, refuse: () => Promise<void> = async () => {}): Promise<Response> {
      const { id, version } = askedBy(event) ?? {}
      const site = tenant(event)
      const upload = id === undefined || version !== undefined ? undefined : await stagedUpload(db(site), site, id)
      if (!upload) throw createError({ status: 403, message: "Invalid or expired link" })
      await verifySignedURL(event, { purpose: purposeOf(upload) })
      const { headers } = event.request
      if (headers.get("content-type")?.toLowerCase() !== upload.type)
        throw createError({ status: 415, message: `This upload takes ${upload.type}` })
      const length = headers.get("content-length")
      if (length !== null && Number(length) !== upload.bytes) throw wrongSize(upload.bytes)
      const body = readBodyStream(event, { maxBodySize: upload.bytes }).pipeThrough(whole(upload.bytes))
      await store().put(upload.key, body, { contentType: upload.type })
      if (!(await stagedUpload(db(site), site, upload.id))) await store().delete(upload.key)
      try {
        await refuse()
      } catch (error) {
        await store().delete(upload.key)
        throw error
      }
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
    },

    /** The store of the image endpoint for a `src` below `/_hamur/cms/media/`. */
    images: {
      /**
       * The blob path of a picture the endpoint makes, judged by its row before any byte is read: of the request's own site, complete, not in
       * the trash, and at no version it has not had. An earlier version is made from the current bytes. The row says the same to every visitor of
       * the site, so the answer is public, as the file itself is.
       */
      async allow(key: string, event: HamurEvent): Promise<ImageBlobAnswer> {
        const { id, version, extension } = mediaFileName(key) ?? {}
        if (id === undefined || version === undefined) return false
        const site = tenant(event)
        const file = await servedMedia(db(site), site, id)
        if (!file || version > file.version || !urls().made(file)) return false
        return version < file.version || extension === extensionOf(file.type)
          ? { pathname: file.key, public: true }
          : false
      },
      get: (pathname: string): Promise<Blob | undefined> => store().get(pathname),
    },
  }
}
