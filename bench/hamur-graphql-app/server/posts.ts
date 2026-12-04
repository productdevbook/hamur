import { defineHandler } from "hamur/server"
import { posts } from "./utils/data.ts"

const body = { data: { posts: posts.map(({ id, title, author }) => ({ id, title, author: { name: author.name } })) } }

export const graphqlPosts = defineHandler({ route: "/api/posts", method: "GET", handler: () => body })
