import { defineHandler } from "hamur/server"
import { toStandardJsonSchema } from "@valibot/to-json-schema"
import * as v from "valibot"

export const renamePost = defineHandler({
  method: "PATCH",
  route: "/api/posts/:id",
  input: toStandardJsonSchema(
    v.object({
      id: v.pipe(v.string(), v.toNumber(), v.integer()),
      title: v.pipe(v.string(), v.minLength(1, "Write a title")),
    }),
  ),
  output: toStandardJsonSchema(v.object({ id: v.number(), title: v.string() })),
  handler: ({ id, title }) => ({ id, title }),
})
