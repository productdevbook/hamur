import { ensureBlob, useBlob } from "@hamur/blob/server"
import { defineHandler, type StandardSchemaV1 } from "hamur/server"

const fileInput: StandardSchemaV1<unknown, { file: File }> = {
  "~standard": {
    version: 1,
    vendor: "docs",
    validate(value) {
      const file = (value as { file?: unknown } | undefined)?.file
      return file instanceof File ? { value: { file } } : { issues: [{ message: "file is required", path: ["file"] }] }
    },
  },
}

export async function storeImage(file: File) {
  ensureBlob(file, { maxSize: "2MB", types: ["image"] })
  return useBlob().put(`images/${crypto.randomUUID()}`, file)
}

export const uploadImage = defineHandler({
  route: "/api/images",
  method: "POST",
  input: fileInput,
  form: { maxBodySize: 3 * 1024 * 1024, maxFileSize: 2 * 1024 * 1024, maxFiles: 1 },
  handler: ({ file }: { file: File }) => storeImage(file),
})

export const image = defineHandler({
  route: "/images/**:pathname",
  method: "GET",
  raw: true,
  handler: ({ pathname }: { pathname: string[] }, { event }) => useBlob().serve(event, `images/${pathname.join("/")}`),
})
