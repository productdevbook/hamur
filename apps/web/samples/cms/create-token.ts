import { requireUser } from "@hamur/auth/middleware"
import { createAccessToken } from "@hamur/auth/server"
import { defineHandler } from "hamur/server"

export const addImportToken = defineHandler({
  route: "/account/import-token",
  method: "POST",
  middleware: [requireUser],
  handler: (_, { event }) =>
    createAccessToken(event, { name: "Import", scopes: ["cms:write"], expiresIn: 90 * 24 * 60 * 60 }),
})
