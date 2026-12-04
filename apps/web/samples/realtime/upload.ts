import { defineHandler, readBodyStream } from "hamur/server"

export const upload = defineHandler({
  route: "/api/upload",
  method: "PUT",
  raw: true,
  async handler(_, { event }) {
    const reader = readBodyStream(event, { maxBodySize: 512 * 1024 * 1024 }).getReader()
    let bytes = 0
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) bytes += chunk.value.byteLength
    return Response.json({ bytes })
  },
})
