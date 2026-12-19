import type { BlobStore } from "@hamur/blob"
import type { Database } from "@hamur/db"
import { createError, readBodyStream, signURL, verifySignedURL, type HamurEvent } from "hamur/server"
import { tenantBlobPath } from "./keys.ts"
import { extensionOf, showsInline } from "./media-type.ts"
import { MEDIA_ROUTE, versionTag, type MediaUrls } from "./media-url.ts"
import { servedMedia, stagedUpload, UPLOAD_TTL, type StagedUpload } from "./media.ts"

export interface MediaFiles {
  db(): Database
  store(): BlobStore
  tenant(event: HamurEvent): string
  urls(): MediaUrls
  /** `app.baseURL`. */
  baseURL: string
  /** Whether the blob driver signs upload URLs of its own; without one the CMS's route takes the bytes. */
  presigns: boolean
}

const IMMUTABLE = "public, max-age=31536000, immutable"
const FILE = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\.([1-9]\d{0,14})\.([a-z0-9]+))?$/

const notFound = () => createError({ status: 404, message: "Blob not found" })

const purposeOf = ({ tenant, id, key, type, bytes }: StagedUpload) =>
  `cms-upload:${JSON.stringify([tenant, id, key, type, bytes])}`

/** The last segment of the request's path, decoded, `""` for one that is no media file's. */
const segmentOf = (event: HamurEvent): string => event.url.pathname.split("/").at(-1)!

/** `attachment` with the file's own name, both forms of it (RFC 6266 §4.3). */
function attachment(name: string): string {
  const encoded = encodeURIComponent(name).replace(/['()*]/g, (char) => `%${char.charCodeAt(0).toString(16)}`)
  return `attachment; filename="${name.replace(/[^\x20-\x7e]|["\\%]/g, "_")}"; filename*=UTF-8''${encoded}`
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
     * `GET /_hamur/cms/media/<id>.<version>.<ext>`: the file as it was uploaded, kept for good since a replace has another version.
     * An earlier version sends to the current one. Anything a visitor of the site may not read is the 404 of a missing blob.
     */
    async answer(event: HamurEvent): Promise<Response> {
      const [, id, v, extension] = FILE.exec(segmentOf(event)) ?? []
      if (id === undefined || v === undefined) throw notFound()
      const file = await servedMedia(db(), tenant(event), id)
      const version = Number(v)
      if (!file || version > file.version) throw notFound()
      if (version < file.version)
        return new Response(null, {
          status: 302,
          headers: { location: urls().file(file), "cache-control": "no-store" },
        })
      if (extension !== extensionOf(file.type)) throw notFound()
      const response = await store().serve(event, file.key, { cacheControl: IMMUTABLE })
      if (!showsInline(file.type)) response.headers.set("content-disposition", attachment(file.name))
      return response
    },

    /** `PUT /_hamur/cms/media/<id>`: the bytes of one upload, whose signed URL names the site, the path, the type and the size. */
    async receive(event: HamurEvent): Promise<Response> {
      const [, id, v] = FILE.exec(segmentOf(event)) ?? []
      const site = tenant(event)
      const upload = id === undefined || v !== undefined ? undefined : await stagedUpload(db(), site, id)
      if (!upload) throw createError({ status: 403, message: "Invalid or expired link" })
      await verifySignedURL(event, { purpose: purposeOf(upload) })
      const { headers } = event.request
      if (headers.get("content-type")?.toLowerCase() !== upload.type)
        throw createError({ status: 415, message: `This upload takes ${upload.type}` })
      const length = headers.get("content-length")
      if (length !== null && Number(length) !== upload.bytes)
        throw createError({ status: 400, message: `This upload takes ${upload.bytes} bytes` })
      await store().put(upload.key, readBodyStream(event, { maxBodySize: upload.bytes }), { contentType: upload.type })
      if (!(await stagedUpload(db(), site, upload.id))) await store().delete(upload.key)
      return new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
    },

    /** The store the image endpoint reads, under `<tenant>/media/<id>`. */
    images: {
      /** Only a picture the endpoint makes, judged by its row before any byte is read, of the request's own site, complete and not in the trash; `v` is never a version it has not had. */
      async allow(key: string, event: HamurEvent, v?: string): Promise<boolean> {
        const site = tenant(event)
        const id = key.split("/").at(-1)!
        if (key !== tenantBlobPath(site, "media", id)) return false
        const file = await servedMedia(db(), site, id)
        return file !== undefined && urls().made(file) && (v === undefined || v <= versionTag(file.version))
      },
      async get(key: string): Promise<Blob | undefined> {
        const [site, , id] = key.split("/").map(decodeURIComponent)
        const file = await servedMedia(db(), site!, id!)
        return file && urls().made(file) ? store().get(file.key) : undefined
      },
    },
  }
}
