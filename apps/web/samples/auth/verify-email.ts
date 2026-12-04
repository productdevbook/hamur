import { requireUser } from "@hamur/auth/middleware"
import { consumeAuthToken, getUserSession, sendAuthLink } from "@hamur/auth/server"
import { createError, defineHandler, defineMiddleware, rateLimit } from "hamur/server"
import { findUserById, updateUser } from "./users.ts"

const perUser = defineMiddleware({
  server: rateLimit({
    limit: 3,
    window: 3600,
    key: async ({ event }) => (await getUserSession(event)).user?.id ?? "anonymous",
  }),
})

export const sendVerification = defineHandler({
  route: "/auth/verify/send",
  method: "POST",
  middleware: [requireUser, perUser],
  async handler(_, { event, context }) {
    const user = await findUserById(context.user.id)
    if (user && !user.emailVerified)
      await sendAuthLink(event, { purpose: "verify-email", email: user.email, data: user.id })
    return { sent: true }
  },
})

export const verifyEmail = defineHandler({
  route: "/auth/verify",
  method: "POST",
  async handler({ token }: { token: string }, { event }) {
    const link = await consumeAuthToken<{ email: string; data: string }>(event, token, "verify-email")
    const user = await findUserById(link.data)
    if (!user || user.email !== link.email) throw createError({ status: 400, message: "Token expired or already used" })
    await updateUser(user.id, { emailVerified: true })
    return { verified: true }
  },
})
