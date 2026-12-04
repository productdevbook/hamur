import { defineHandler, type StandardSchemaV1 } from "hamur/server"

const post: StandardSchemaV1<{ title: string }> = {
  "~standard": { version: 1, vendor: "fixture", validate: (value) => ({ value: value as { title: string } }) },
}

export const postApiPosts = defineHandler({
  route: "/api/posts",
  method: "POST",
  input: post,
  handler() {
    return { created: true }
  },
})
