import { UPLOAD_SECRET } from "#hamur/env/private"
import { defineHandler } from "hamur/server"
import { handleMultipartUpload } from "@hamur/blob/server"
import { requireUser } from "./blob-auth.ts"

export const upload = defineHandler({
  method: "*",
  route: "/upload/:action",
  raw: true,
  async handler({ action }: { action: string }, { event }) {
    const user = await requireUser(event)
    return handleMultipartUpload(event, {
      action,
      pathname: (name) => `uploads/${user.id}/${name}`,
      ensure: { maxSize: "2GB" },
      direct: true,
      secret: UPLOAD_SECRET,
    })
  },
})
