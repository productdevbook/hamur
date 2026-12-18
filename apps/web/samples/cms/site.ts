import { useMenu, useTenant } from "@hamur/cms/server"
import { defineHandler } from "hamur/server"

export const site = defineHandler({
  route: "/api/site",
  method: "GET",
  handler: async (_, { event }) => {
    const [menu, tenant] = await Promise.all([useMenu(event, "main"), useTenant(event)])
    return { menu, theme: tenant?.settings.theme ?? "default" }
  },
})
