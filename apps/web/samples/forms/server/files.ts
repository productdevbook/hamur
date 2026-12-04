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

export const upload = defineHandler({
  form: { maxBodySize: 16 * 1024 * 1024, maxFileSize: 5 * 1024 * 1024, maxFiles: 3 },
  async handler({ photos }: { photos: File[] }) {
    return { names: photos.map((photo) => photo.name), bytes: photos.reduce((sum, photo) => sum + photo.size, 0) }
  },
})
