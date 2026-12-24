import { requireUserSession } from "@hamur/auth/server"
import { claimPurchases } from "@hamur/polar/server"
import { createError, type HamurEvent } from "hamur/server"
import { hasAccount } from "./users.ts"

export async function claimShared(event: HamurEvent) {
  const { user } = await requireUserSession(event)
  if (!user.emailVerified) throw createError({ status: 403, message: "Confirm your email address first" })
  return claimPurchases(event, {
    verifiedEmail: user.email,
    adopt: async (externalId) => !(await hasAccount(externalId)),
  })
}
