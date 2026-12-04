import { defineHandler, fail } from "hamur/server"

let loads = 0

export const loadForm = defineHandler({
  method: "GET",
  handler() {
    return { loads: ++loads }
  },
})

export const saveForm = defineHandler({
  async handler(input: { title?: string }) {
    await new Promise((resolve) => setTimeout(resolve, 500))
    const title = (input.title ?? "").trim()
    if (!title) return fail(422, { errors: { title: "Title is required" } })
    return { saved: title }
  },
})
