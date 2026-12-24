import { requireUserSession } from "@hamur/auth/server"
import { claimPurchases } from "@hamur/polar/server"
import { createError, defineHandler } from "hamur/server"

export const claim = defineHandler({
  route: "/api/claim",
  method: "POST",
  async handler(_, { event }) {
    const { user } = await requireUserSession(event)
    if (!user.emailVerified) throw createError({ status: 403, message: "Confirm your email address first" })
    return { result: await claimPurchases(event, { verifiedEmail: user.email }) }
  },
})
