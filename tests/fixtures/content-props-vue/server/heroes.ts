import store from "#hamur/content/store"
import { defineHandler } from "hamur/server"

export const heroes = defineHandler({
  route: "/api/heroes",
  method: "GET",
  handler: () => store.entries("heroes"),
})
