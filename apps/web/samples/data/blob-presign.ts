import { createError, defineHandler } from "hamur/server"
import { ensureBlob, useBlob } from "@hamur/blob/server"
import { requireUser } from "./blob-auth.ts"

export const signUpload = defineHandler({
  route: "/api/sign-upload",
  method: "POST",
  async handler(_, { event }) {
    const user = await requireUser(event)
    const pathname = `inbox/${user.id}/photo.png`
    return {
      pathname,
      url: await useBlob().presign(pathname, { method: "PUT", contentType: "image/png", expiresIn: 300 }),
    }
  },
})

export const confirmUpload = defineHandler({
  route: "/api/confirm-upload",
  method: "POST",
  async handler(_, { event }) {
    const user = await requireUser(event)
    const pathname = `inbox/${user.id}/photo.png`
    const blob = useBlob()
    const head = await blob.head(pathname)
    if (!head) throw createError({ status: 404, message: "Nothing uploaded" })
    try {
      ensureBlob(head, { maxSize: "8MB", types: ["image"] })
    } catch (error) {
      await blob.delete(pathname)
      throw error
    }
    return head
  },
})
