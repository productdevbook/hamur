import { defineHandler } from "hamur/server"
import * as z from "zod"

export const renamePost = defineHandler({
  route: "/api/posts/:id",
  method: "PATCH",
  input: z.object({
    id: z.coerce.number(),
    title: z.string().min(1, "Write a title"),
  }),
  handler({ id, title }) {
    return { id, title }
  },
})
