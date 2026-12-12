// The augmentation alone does not load "hamur" under TS 7.
import type {} from "hamur"
import type { HamurEvent, Secret } from "hamur/server"
import type { BlobDriverName } from "./table.ts"

export type { Secret }

export type BlobDriverConfig =
  | { driver: "fs"; base?: string }
  | {
      driver: "s3"
      bucket?: Secret
      region?: Secret
      endpoint?: Secret
      accessKeyId?: Secret
      secretAccessKey?: Secret
      sessionToken?: Secret
      virtualHostedStyle?: boolean
      base?: string
    }
  | { driver: "cloudflare-r2"; binding?: string; base?: string }

export type BlobConfig = BlobDriverConfig & { dev?: BlobConfig }

/** One driver config as the build resolved it: defaults filled, no `dev`. */
export type ResolvedBlobDriver =
  | { driver: "fs"; base: string }
  | ({ driver: "s3"; base: string } & Partial<
      Record<"bucket" | "region" | "endpoint" | "accessKeyId" | "secretAccessKey" | "sessionToken", Secret>
    > & { virtualHostedStyle?: boolean })
  | { driver: "cloudflare-r2"; binding: string; base: string }

export interface BlobPutOptions {
  contentType?: string
  addRandomSuffix?: boolean
  customMetadata?: Record<string, string>
}

export interface BlobObject {
  pathname: string
  contentType: string
  size: number
  /** Quoted, the HTTP form. */
  etag: string
  uploadedAt: Date
  customMetadata: Record<string, string>
}

/** One entry of a listing: what every backend's listing gives without reading each object (`head` gives the rest). */
export interface BlobListItem {
  pathname: string
  size: number
  etag: string
  uploadedAt: Date
}

export interface BlobList {
  blobs: BlobListItem[]
  cursor?: string
  hasMore: boolean
  folders?: string[]
}

export interface BlobListOptions {
  prefix?: string
  limit?: number
  cursor?: string
  folded?: boolean
}

export type BlobBody = string | ArrayBuffer | Uint8Array | Blob | ReadableStream<Uint8Array>

export interface BlobStore {
  put(pathname: string, body: BlobBody, options?: BlobPutOptions): Promise<BlobObject>
  get(pathname: string): Promise<Blob | undefined>
  head(pathname: string): Promise<BlobObject | undefined>
  list(options?: BlobListOptions): Promise<BlobList>
  delete(pathnames: string | string[]): Promise<void>
  serve(event: HamurEvent, pathname: string, options?: BlobServeOptions): Promise<Response>
  presign(
    pathname: string,
    options: { method: "GET" | "PUT"; expiresIn?: number; contentType?: string },
  ): Promise<string>
}

export interface BlobServeOptions {
  /** Default `private, no-cache`: a shared cache keeps nothing and a browser revalidates with the ETag. */
  cacheControl?: string
}

/** What a driver stores: the store has checked the pathname, filled `contentType` and checked `customMetadata`. */
export interface BlobWrite {
  contentType: string
  customMetadata: Record<string, string>
}

/** The backend of a `BlobStore`; keys are checked pathnames, the driver adds its `base`. */
export interface BlobDriver {
  readonly name: BlobDriverName
  put(pathname: string, body: Uint8Array | Blob | ReadableStream<Uint8Array>, write: BlobWrite): Promise<BlobObject>
  get(pathname: string): Promise<Blob | undefined>
  head(pathname: string): Promise<BlobObject | undefined>
  /** `limit` is 1 – 1000 and `prefix` a checked prefix. */
  list(options: { prefix: string; limit: number; cursor?: string; folded: boolean }): Promise<BlobList>
  delete(pathnames: string[]): Promise<void>
  /**
   * The bytes of the version whose ETag is `etag`, or the inclusive range of them, as a stream; `"changed"` when the
   * pathname now holds another version, undefined when it holds none.
   */
  open(
    pathname: string,
    etag: string,
    range?: { start: number; end: number },
  ): Promise<ReadableStream<Uint8Array> | "changed" | undefined>
  /** A URL signed for one request on the backend itself; a driver that cannot sign one throws. */
  presign(pathname: string, request: BlobPresignRequest): Promise<string>
  /** The steps of a multipart upload whose parts the caller sends one by one. */
  multipart: BlobMultipartDriver
}

/** One stored part of a multipart upload, as `complete` lists it. */
export interface BlobUploadedPart {
  partNumber: number
  etag: string
}

/**
 * The backend's native multipart upload; `uploadId` is the backend's. A step on an upload that does not exist, or that
 * belongs to another pathname, throws a 404 `Upload not found`; `abort` of one does nothing.
 */
export interface BlobMultipartDriver {
  create(pathname: string, write: BlobWrite): Promise<string>
  /** Stores part `partNumber` (1 – 10000) and returns its ETag. */
  uploadPart(pathname: string, uploadId: string, partNumber: number, body: Uint8Array): Promise<string>
  /** Joins the listed parts, in `partNumber` order, into the object at `pathname`. */
  complete(pathname: string, uploadId: string, parts: BlobUploadedPart[]): Promise<BlobObject>
  abort(pathname: string, uploadId: string): Promise<void>
}

/** What `presignS3` signs besides the key; `contentLength` and `query` sign an `UploadPart` URL. */
export interface BlobPresignRequest {
  method: "GET" | "PUT"
  expiresIn: number
  contentType?: string
  contentLength?: number
  query?: Record<string, string>
}

/** Resolves an `env("NAME")` option to its value at run time; `option` names it in the error. */
export type ReadSecret = (option: string, value: Secret | undefined) => string | undefined

declare module "hamur" {
  interface HamurModuleOptions {
    blob?: BlobConfig
  }
}
