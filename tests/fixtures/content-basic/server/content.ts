import store from "#hamur/content/store"
import { appGrant } from "@hamur/content/db"
import { defineHandler } from "hamur/server"

export const contentCollection = defineHandler({
  route: "/api/content/:name",
  method: "GET",
  handler: (input: { name: string }) => store.entries(appGrant(input.name)),
})
