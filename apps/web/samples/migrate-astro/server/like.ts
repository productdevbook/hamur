import { defineHandler } from "hamur/server"
import { schema } from "../../migrate-next/server/schema.ts"

const likeInput = schema<{ postId: string }>(
  { type: "object", properties: { postId: { type: "string" } }, required: ["postId"] },
  (value) => {
    const postId = (value as { postId?: unknown } | undefined)?.postId
    return typeof postId === "string" && postId
      ? { value: { postId } }
      : { issues: [{ message: "A post is required", path: ["postId"] }] }
  },
)

export const like = defineHandler({
  input: likeInput,
  handler({ postId }, { event }) {
    event.log.info("liked", { postId })
    return { postId, likes: 1 }
  },
})
