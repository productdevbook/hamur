import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"

export const loadDashRedirects = defineHandler({
  method: "GET",
  handler(): string {
    throw redirect("/about")
  },
})
