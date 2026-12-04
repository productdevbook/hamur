/// <reference path="../env.d.ts" />
import { bodyLimit, config, drivers, preset, prerender } from "#hamur/blob/config"
import { readSecret } from "hamur/server/internal"
import { chooseDriver } from "../runtime/choose.ts"
import { createMultipartUpload } from "../runtime/multipart.ts"
import { createBlobStore } from "../runtime/store.ts"
import type { BlobDriver, BlobStore, ReadSecret } from "../types.ts"

const secret: ReadSecret = (option, value) => (value === undefined ? undefined : readSecret(value, `blob.${option}`))

let opened: Promise<BlobDriver> | undefined

function openDriver(): Promise<BlobDriver> {
  return (opened ??= (async () => {
    const chosen = chooseDriver(import.meta.prerender === true, config, prerender)
    const { default: open } = await drivers[chosen.driver]!()
    return open(chosen, secret)
  })().catch((error: unknown) => {
    opened = undefined
    throw error
  }))
}

export const store: BlobStore = createBlobStore(openDriver)

export const multipartUpload = createMultipartUpload(openDriver, { preset, bodyLimit })
