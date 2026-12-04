import type { HamurEvent } from "hamur/server"
import type { MultipartUploadOptions } from "../runtime/multipart.ts"
import type { BlobStore } from "../types.ts"
import { multipartUpload, store } from "./blob.ts"

export { ensureBlob } from "./ensure.ts"
export type { MultipartUploadOptions } from "../runtime/multipart.ts"

/** The app's blob store, on the driver the build chose (`blob.dev` under `hamur dev` and the prerender). */
export function useBlob(): BlobStore {
  return store
}

/**
 * One step of a multipart upload (`create`, `upload`, `complete`, `abort`) in a raw handler on
 * `/<path>/:action`; with `direct: true` on the `s3` driver each part goes from the browser to storage on a presigned URL.
 */
export function handleMultipartUpload(event: HamurEvent, options: MultipartUploadOptions): Promise<Response> {
  return multipartUpload(event, options)
}
