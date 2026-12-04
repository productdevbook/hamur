import store from "#hamur/content/store"
import { defineHandler } from "hamur/server"

export const contentCollection = defineHandler({
  route: "/api/content/:name",
  method: "GET",
  handler: (input: { name: string }) => store.entries(input.name),
})
