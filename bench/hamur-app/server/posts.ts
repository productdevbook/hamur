import { defineHandler } from "hamur/server"

const all = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  title: `Post ${i + 1}`,
  body: `Body of post ${i + 1}. Lorem ipsum dolor sit amet, consectetur adipiscing elit.`,
}))

export const posts = defineHandler({ route: "/api/posts", method: "GET", handler: () => all })
