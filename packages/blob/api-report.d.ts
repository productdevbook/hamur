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

// @hamur/blob/diagnostics
declare module "@hamur/blob/diagnostics" {
  export const DIAGNOSTICS: {
    readonly HAMUR_E5201: {
      readonly title: "A blob option has an invalid value"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A `blob` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5202: {
      readonly title: "blob.binding is already a binding of the wrangler config"
      readonly message: "blob.binding {binding} is already the {taken} binding of the app's wrangler config; set blob.binding to another name"
      readonly cause: "`blob.binding` is the name of a binding the app's wrangler config already has."
      readonly fix: "Set `blob.binding` to another name."
    }
    readonly HAMUR_E5203: {
      readonly title: "The preset has a file system that does not keep files, and blob.driver is not set"
      readonly message: '@hamur/blob needs blob.driver on the {preset} preset: its file system does not keep files; use "s3"'
      readonly cause: "The preset's file system does not keep files (Vercel, Netlify and the like) and `blob.driver` is not set."
      readonly fix: 'Set `blob.driver` to `"s3"`.'
    }
    readonly HAMUR_E5204: {
      readonly title: "The cloudflare-r2 blob driver is used under hamur dev"
      readonly message: '@hamur/blob: the "cloudflare-r2" driver cannot run under hamur dev (it runs on: cloudflare); set blob.dev'
      readonly cause: '`blob.driver` is `"cloudflare-r2"` and the app runs under `hamur dev`, where it cannot run.'
      readonly fix: "Set `blob.dev` to a driver that runs in dev."
    }
    readonly HAMUR_E5205: {
      readonly title: "A blob driver cannot run on the preset"
      readonly message: '@hamur/blob: the "{driver}" driver cannot run on the "{preset}" preset (it runs on: {presets})'
      readonly cause: "The blob driver cannot run on the preset. The message lists the presets it runs on."
      readonly fix: "Use another driver, or a preset the message lists."
    }
    readonly HAMUR_E5206: {
      readonly title: "The wrangler config does not declare the R2 binding of the blob driver"
      readonly message: 'blob uses the cloudflare-r2 binding "{binding}", which the app\'s wrangler config does not declare; add an r2_buckets entry with binding "{binding}"'
      readonly cause: "The blob driver is `cloudflare-r2` and the wrangler config has no `r2_buckets` entry for its binding."
      readonly fix: "Add an `r2_buckets` entry with that `binding`."
    }
    readonly HAMUR_E5207: {
      readonly title: "A blob function got an invalid argument"
      readonly message: "{subject} must be {expected} (got {shown})"
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5208: {
      readonly title: "The s3 blob driver has no setting"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "The `s3` driver needs a bucket, an endpoint and keys, and one of them is in neither `blob` nor the environment."
      readonly fix: "Set the option the message names under `blob`, or its `S3_` or `AWS_` variable."
    }
    readonly HAMUR_E5209: {
      readonly title: "The R2 binding of the blob driver is not in env"
      readonly message: 'The cloudflare-r2 blob driver found no R2 binding "{binding}" in env (blob.binding; declare it in r2_buckets of the wrangler config)'
      readonly cause: "The `cloudflare-r2` driver found no value for its binding in the Worker's `env`."
      readonly fix: "Declare the binding in `r2_buckets` of the wrangler config, and set `blob.binding` to its name."
    }
    readonly HAMUR_E5210: {
      readonly title: "handleMultipartUpload needs direct: true on this preset"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "The preset limits a request body, so a part of 5 MiB or more cannot pass through the server."
      readonly fix: "Set `direct: true` and use the `s3` driver, so the browser sends the parts to the bucket."
    }
    readonly HAMUR_E5211: {
      readonly title: "handleMultipartUpload with direct: true needs the s3 driver"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "Direct uploads are presigned requests to the bucket, and only the `s3` driver signs them."
      readonly fix: 'Set `blob.driver` to `"s3"`, or remove `direct: true`.'
    }
    readonly HAMUR_E5212: {
      readonly title: "The preset has no blob driver and blob.driver is not set"
      readonly message: "@hamur/blob has no driver for this preset; set blob.driver"
      readonly cause: "`@hamur/blob` picks a driver for the preset, and this preset has no default."
      readonly fix: "Set `blob.driver`."
    }
    readonly HAMUR_E5213: {
      readonly title: "The cloudflare-r2 blob driver is used in the prerender"
      readonly message: '@hamur/blob: the "cloudflare-r2" driver cannot run in the prerender (it runs on: cloudflare); set blob.dev'
      readonly cause: "The prerender runs outside Cloudflare, where the `cloudflare-r2` driver cannot run."
      readonly fix: "Set `blob.dev` to a driver that runs in the prerender."
    }
    readonly HAMUR_E5214: {
      readonly title: "A blob function got an invalid argument (Invalid blob list cursor …)"
      readonly message: "Invalid blob list cursor {cursor}"
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5215: {
      readonly title: "A blob function got an invalid argument (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5216: {
      readonly title: 'A blob function got an invalid argument (Invalid customMetadata key …: use a-z, 0-9 and "-")'
      readonly message: 'Invalid customMetadata key {key}: use a-z, 0-9 and "-"'
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5217: {
      readonly title: "A blob function got an invalid argument (Invalid customMetadata value for …: use printable ASCII with no leading or trailing space)"
      readonly message: "Invalid customMetadata value for {key}: use printable ASCII with no leading or trailing space"
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5218: {
      readonly title: "A blob function got an invalid argument (customMetadata is … bytes; keys and values together may hold at most … (S3's limit))"
      readonly message: "customMetadata is {bytes} bytes; keys and values together may hold at most {METADATA_BYTES} (S3's limit)"
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5219: {
      readonly title: "A blob function got an invalid argument (Invalid blob content type …: use one type/subtype with optional ; parameters)"
      readonly message: "Invalid blob content type {type}: use one type/subtype with optional ; parameters"
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5220: {
      readonly title: "A blob function got an invalid argument (blob put takes a string, ArrayBuffer, Uint8Array, Blob or ReadableStream body)"
      readonly message: "blob put takes a string, ArrayBuffer, Uint8Array, Blob or ReadableStream body"
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5221: {
      readonly title: "A blob function got an invalid argument (presign contentType is signed on a PUT only: a GET sends no body)"
      readonly message: "presign {option} is signed on a PUT only: a GET sends no body"
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5222: {
      readonly title: "A blob function got an invalid argument (Invalid presign content type …: pass …, the form that is signed)"
      readonly message: "Invalid presign content type {contentType}: pass {checkContentTypeContentType}, the form that is signed"
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5223: {
      readonly title: "A blob function got an invalid argument (missing requirement)"
      readonly message: "{subject} needs {requirement}"
      readonly cause: "A call on the blob store (`put`, `list`, `presign`, `ensureBlob`, `handleMultipartUpload`) got a value it does not accept. The message names the call, the argument and what it expects."
      readonly fix: "Pass the value the message asks for."
    }
    readonly HAMUR_E5224: {
      readonly title: "A blob option has an invalid value (unknown key)"
      readonly message: "{subject} has no {name} (it takes: {allowed})"
      readonly cause: "A `blob` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5225: {
      readonly title: "A blob option has an invalid value (wrong value without the value)"
      readonly message: "{subject} must be {expected}"
      readonly cause: "A `blob` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
    readonly HAMUR_E5226: {
      readonly title: "A blob option has an invalid value (blob.dev cannot hold a dev of its own)"
      readonly message: "blob.dev cannot hold a dev of its own"
      readonly cause: "A `blob` option has a value the module does not accept. The message names the option."
      readonly fix: "Fix the option as the message says."
    }
  }
}
