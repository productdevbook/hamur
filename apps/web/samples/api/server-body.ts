import { defineHandler, readBody, readFormData, readBodyBytes } from "hamur/server"
import type { BodyOptions } from "hamur/server"

const limit: BodyOptions = { maxBodySize: 64 * 1024 }

export const upload = defineHandler({
  route: "/api/upload",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const type = event.request.headers.get("content-type") ?? ""
    if (type.startsWith("multipart/form-data")) return { fields: [...(await readFormData(event, limit)).keys()] }
    if (type.startsWith("application/json")) return { json: await readBody<{ name?: string }>(event, limit) }
    return { bytes: (await readBodyBytes(event, limit))?.byteLength ?? 0 }
  },
})
