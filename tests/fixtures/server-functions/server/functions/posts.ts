import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"

const titles = ["First post"]

export const listPosts = defineHandler({ method: "GET", handler: () => [...titles] })

export const addPost = defineHandler({
  handler(input: { title?: string }) {
    titles.push(String(input.title ?? ""))
    return redirect("/posts")
  },
})
