import { ensureBlob, useBlob } from "@hamur/blob/server"
import { createError, defineHandler, readMultipart } from "hamur/server"

export async function storeImage(file: File) {
  ensureBlob(file, { maxSize: "2MB", types: ["image"] })
  return useBlob().put(`images/${crypto.randomUUID()}`, file)
}

export const uploadImage = defineHandler({
  route: "/api/images",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const form = await readMultipart(event, { maxBodySize: 3 * 1024 * 1024, maxFileSize: 2 * 1024 * 1024, maxFiles: 1 })
    const file = form.get("file")
    if (!(file instanceof File)) throw createError({ status: 400, message: "file is required" })
    return Response.json(await storeImage(file))
  },
})

export const image = defineHandler({
  route: "/images/**:pathname",
  method: "GET",
  raw: true,
  handler: ({ pathname }: { pathname: string[] }, { event }) => useBlob().serve(event, `images/${pathname.join("/")}`),
})
