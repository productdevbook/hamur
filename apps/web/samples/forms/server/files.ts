import { defineHandler } from "hamur/server"

export const checksum = defineHandler({
  async handler({ file }: { file: File }) {
    const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer())
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
  },
})

export const report = defineHandler({
  handler: () => new File(["id,title\n"], "todos.csv", { type: "text/csv" }),
})
