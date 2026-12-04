import { defineHandler } from "hamur/server"

export const upload = defineHandler({
  form: { maxBodySize: 16 * 1024 * 1024, maxFileSize: 5 * 1024 * 1024, maxFiles: 3 },
  handler({ photos }: { photos: File | File[] }) {
    const files = [photos].flat()
    return { names: files.map((file) => file.name), bytes: files.reduce((sum, file) => sum + file.size, 0) }
  },
})
