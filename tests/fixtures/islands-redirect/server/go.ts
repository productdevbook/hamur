import { defineHandler } from "hamur/server"
import { redirect } from "hamur/app"

export const go = defineHandler({ method: "POST", handler: async () => redirect("/done?from=island") })
