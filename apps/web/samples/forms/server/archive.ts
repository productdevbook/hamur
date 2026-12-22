import { defineHandler } from "hamur/server"
import { posts } from "./utils/posts.ts"

export const listArchive = defineHandler({
  method: "GET",
  handler({ year, page = "1" }: { year: string; page?: string }) {
    const from = (Number(page) - 1) * 20
    return { year, titles: [...posts.values()].slice(from, from + 20).map(({ title }) => title) }
  },
})
