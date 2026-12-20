import store from "#hamur/content/store"
import { appGrant } from "@hamur/content/db"
import { defineHandler } from "hamur/server"

export const heroes = defineHandler({
  route: "/api/heroes",
  method: "GET",
  handler: () => store.entries(appGrant("heroes")),
})
