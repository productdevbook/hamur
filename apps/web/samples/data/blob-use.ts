import { defineHandler } from "hamur/server"
import { useBlob } from "@hamur/blob/server"

export const report = defineHandler({
  route: "/api/report",
  method: "POST",
  async handler() {
    const blob = useBlob()
    const stored = await blob.put("reports/2026/summary.txt", "All good", { customMetadata: { author: "ada" } })
    const head = await blob.head(stored.pathname)
    const page = await blob.list({ prefix: "reports/", folded: true, limit: 100 })
    await blob.delete("reports/2025/old.txt")
    return { size: head?.size, folders: page.folders, count: page.blobs.length }
  },
})
