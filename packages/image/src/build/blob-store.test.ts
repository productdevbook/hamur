import { expect, test } from "bun:test"
import type { HamurContext } from "hamur/kit"
import { withHamur } from "../../../hamur/src/kit/context.ts"
import { addImageBlobStore, blobStoresOf } from "./blob-store.ts"

test("a store's prefix starts and ends with a slash and is no path of remote sources", async () => {
  const hamur = {} as HamurContext
  await withHamur(hamur, async () => {
    for (const prefix of ["avatars", "/avatars", "/_http/", "/_https/", "/_https/cdn.test/"])
      expect(() => addImageBlobStore("/app/store.ts", prefix)).toThrow(
        `addImageBlobStore takes a prefix that starts and ends with "/" and is not below "/_http/" or "/_https/" (got "${prefix}")`,
      )
    for (const prefix of ["/avatars/", "/_https-files/"]) addImageBlobStore("/app/store.ts", prefix)
  })
  expect(blobStoresOf(hamur).map(({ prefix }) => prefix)).toEqual(["/avatars/", "/_https-files/"])
})
