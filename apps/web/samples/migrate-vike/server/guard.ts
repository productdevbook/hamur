import { unauthorized } from "hamur/app"
import { defineMiddleware, useSession } from "hamur/server"

export const admin = defineMiddleware(async ({ event }) => {
  const { data } = await useSession<{ user?: string }>(event)
  if (!data.user) unauthorized()
})
