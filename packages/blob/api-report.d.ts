// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/blob
declare module "@hamur/blob" {
  type BlobBody = string | ArrayBuffer | Uint8Array | Blob | ReadableStream<Uint8Array>
  export type BlobConfig = BlobDriverConfig & {
    dev?: BlobConfig
  }
  type BlobDriverConfig =
    | {
        driver: "fs"
        base?: string
      }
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
    | {
        driver: "cloudflare-r2"
        binding?: string
        base?: string
      }
  export interface BlobList {
    blobs: BlobListItem[]
    cursor?: string
    hasMore: boolean
    folders?: string[]
  }
  export interface BlobListItem {
    pathname: string
    size: number
    etag: string
    uploadedAt: Date
  }
  interface BlobListOptions {
    prefix?: string
    limit?: number
    cursor?: string
    folded?: boolean
  }
  export interface BlobObject {
    pathname: string
    contentType: string
    size: number
    etag: string
    uploadedAt: Date
    customMetadata: Record<string, string>
  }
  export interface BlobPutOptions {
    contentType?: string
    addRandomSuffix?: boolean
    customMetadata?: Record<string, string>
  }
  export interface BlobServeOptions {
    cacheControl?: string
  }
  export interface BlobStore {
    put(pathname: string, body: BlobBody, options?: BlobPutOptions): Promise<BlobObject>
    get(pathname: string): Promise<Blob | undefined>
    head(pathname: string): Promise<BlobObject | undefined>
    list(options?: BlobListOptions): Promise<BlobList>
    delete(pathnames: string | string[]): Promise<void>
    serve(event: HamurEvent, pathname: string, options?: BlobServeOptions): Promise<Response>
    presign(
      pathname: string,
      options: {
        method: "GET" | "PUT"
        expiresIn?: number
        contentType?: string
        contentLength?: number
      },
    ): Promise<string>
  }
  const _default: import("hamur/kit").HamurModule<BlobConfig, BlobConfig>
  export { _default as default }
}

// @hamur/blob/server
declare module "@hamur/blob/server" {
  type BlobBody = string | ArrayBuffer | Uint8Array | Blob | ReadableStream<Uint8Array>
  interface BlobList {
    blobs: BlobListItem[]
    cursor?: string
    hasMore: boolean
    folders?: string[]
  }
  interface BlobListItem {
    pathname: string
    size: number
    etag: string
    uploadedAt: Date
  }
  interface BlobListOptions {
    prefix?: string
    limit?: number
    cursor?: string
    folded?: boolean
  }
  interface BlobObject {
    pathname: string
    contentType: string
    size: number
    etag: string
    uploadedAt: Date
    customMetadata: Record<string, string>
  }
  interface BlobPutOptions {
    contentType?: string
    addRandomSuffix?: boolean
    customMetadata?: Record<string, string>
  }
  interface BlobServeOptions {
    cacheControl?: string
  }
  type BlobSize = number | `${number}${"B" | "KB" | "MB" | "GB"}`
  interface BlobStore {
    put(pathname: string, body: BlobBody, options?: BlobPutOptions): Promise<BlobObject>
    get(pathname: string): Promise<Blob | undefined>
    head(pathname: string): Promise<BlobObject | undefined>
    list(options?: BlobListOptions): Promise<BlobList>
    delete(pathnames: string | string[]): Promise<void>
    serve(event: HamurEvent, pathname: string, options?: BlobServeOptions): Promise<Response>
    presign(
      pathname: string,
      options: {
        method: "GET" | "PUT"
        expiresIn?: number
        contentType?: string
        contentLength?: number
      },
    ): Promise<string>
  }
  export interface MultipartUploadOptions {
    action: string
    pathname?: (name: string) => string
    ensure?: {
      maxSize?: BlobSize
      types?: string[]
    }
    put?: {
      addRandomSuffix?: boolean
      customMetadata?: Record<string, string>
    }
    direct?: boolean
    expiresIn?: number
    secret: Secret
  }
  export function ensureBlob(
    blob: Blob | BlobObject,
    options: {
      maxSize?: BlobSize
      types?: string[]
    },
  ): void
  export function handleMultipartUpload(event: HamurEvent, options: MultipartUploadOptions): Promise<Response>
  export function useBlob(): BlobStore
}

// @hamur/blob/client
declare module "@hamur/blob/client" {
  interface BlobObject {
    pathname: string
    contentType: string
    size: number
    etag: string
    uploadedAt: Date
    customMetadata: Record<string, string>
  }
  export interface MultipartFileOptions {
    pathname?: string
    onProgress?: (sent: number, total: number) => void
  }
  export interface MultipartUpload {
    completed: Promise<BlobObject>
    abort(): Promise<void>
  }
  export interface MultipartUploadClientOptions {
    partSize?: number
    concurrency?: number
  }
  export function useMultipartUpload(
    url: string,
    options?: MultipartUploadClientOptions,
  ): (file: File, fileOptions?: MultipartFileOptions) => MultipartUpload
}
