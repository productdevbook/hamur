import { defineHandler, std } from "hamur/server"

const likeInput = std.object({ postId: std.string({ min: 1 }) })

export const like = defineHandler({
  input: likeInput,
  handler({ postId }, { event }) {
    event.log.info("liked", { postId })
    return { postId, likes: 1 }
  },
})
