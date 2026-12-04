import { defineHandler, type StandardSchemaV1 } from "hamur/server"

const id: StandardSchemaV1<unknown, string> = {
  "~standard": {
    version: 1,
    vendor: "playground",
    validate: (value) => (typeof value === "string" ? { value } : { issues: [{ message: "Expected a string" }] }),
  },
}

export const getPost = defineHandler({
  input: id,
  handler: (postId) => ({ id: postId, title: `Post ${postId}`, at: new Date() }),
})
