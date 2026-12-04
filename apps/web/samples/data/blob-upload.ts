import { defineHandler } from "hamur/server"
import { ensureBlob, useBlob } from "@hamur/blob/server"
import { requireUser } from "./blob-auth.ts"

const fileInput = {
  "~standard": {
    version: 1 as const,
    vendor: "docs",
    validate: (value: unknown) => {
      const file = (value as { file?: unknown } | undefined)?.file
      return file instanceof File ? { value: { file } } : { issues: [{ message: "file is required", path: ["file"] }] }
    },
  },
}

export const uploadAvatar = defineHandler({
  route: "/api/avatar",
  method: "POST",
  input: fileInput,
  form: { maxBodySize: 9 * 1024 * 1024, maxFileSize: 8 * 1024 * 1024, maxFiles: 1 },
  async handler({ file }: { file: File }, { event }) {
    const user = await requireUser(event)
    ensureBlob(file, { maxSize: "8MB", types: ["image"] })
    return useBlob().put(`avatars/${user.id}`, file)
  },
})
