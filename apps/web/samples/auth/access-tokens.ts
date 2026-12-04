import { requireAccessToken, requireUser } from "@hamur/auth/middleware"
import { createAccessToken, revokeAccessToken } from "@hamur/auth/server"
import { createError, defineHandler } from "hamur/server"
import { schema } from "../forms/server/utils/schema.ts"

const tokenName = schema<{ name: string }>(
  { type: "object", properties: { name: { type: "string" } }, required: ["name"] },
  (value) => {
    const name = (value as { name?: unknown } | undefined)?.name
    return typeof name === "string" && name.trim() !== "" && name.length <= 80
      ? { value: { name: name.trim() } }
      : { issues: [{ message: "Give the token a name of up to 80 characters", path: ["name"] }] }
  },
)

const tokenId = schema<{ id: string }>(
  { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  (value) => {
    const id = (value as { id?: unknown } | undefined)?.id
    return typeof id === "string" && id ? { value: { id } } : { issues: [{ message: "An id is required" }] }
  },
)

export const addToken = defineHandler({
  route: "/account/tokens",
  method: "POST",
  middleware: [requireUser],
  input: tokenName,
  handler: ({ name }, { event }) =>
    createAccessToken(event, { name, scopes: ["reports:read"], expiresIn: 90 * 24 * 60 * 60 }),
})

export const removeToken = defineHandler({
  route: "/account/tokens/remove",
  method: "POST",
  middleware: [requireUser],
  input: tokenId,
  handler: async ({ id }, { event }) => {
    await revokeAccessToken(event, id)
    return { removed: true }
  },
})

export const listReports = defineHandler({
  route: "/api/reports",
  method: "GET",
  middleware: [requireAccessToken],
  handler(_, { context }) {
    if (!context.accessToken.scopes.includes("reports:read")) throw createError({ status: 403, message: "Forbidden" })
    return [{ id: "2026-12", owner: context.user.id }]
  },
})
