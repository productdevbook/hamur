import { queryCollectionNavigation } from "@hamur/content/query"
import { defineHandler } from "hamur/server"

export const getNavigation = defineHandler({
  method: "GET",
  handler: () => queryCollectionNavigation("docs"),
})
