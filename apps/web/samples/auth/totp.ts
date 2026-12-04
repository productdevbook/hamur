import { requireUser } from "@hamur/auth/middleware"
import {
  createRecoveryCodes,
  createTotp,
  getUserSession,
  matchRecoveryCode,
  setUserSession,
  verifyTotp,
} from "@hamur/auth/server"
import { createError, defineHandler, defineMiddleware, rateLimit, seal, unseal } from "hamur/server"
import { findUserById, spendRecoveryHash, updateUser, type UserRecord } from "./users.ts"

const SECRET = "totp-secret"
const TICKET = "totp-ticket"

export const totpTicket = (userId: string): Promise<string> => seal({ userId }, { purpose: TICKET, ttl: 300 })

const ticketUser = async (ticket: unknown): Promise<string | undefined> =>
  typeof ticket === "string" ? (await unseal<{ userId: string }>(ticket, { purpose: TICKET }))?.userId : undefined

const bySession = defineMiddleware({
  server: rateLimit({
    limit: 5,
    window: 300,
    key: async ({ event }) => (await getUserSession(event)).user?.id ?? "anonymous",
  }),
})

const byTicket = defineMiddleware({
  server: rateLimit({
    limit: 5,
    window: 300,
    key: async ({ input }) => (await ticketUser((input as { ticket?: unknown } | undefined)?.ticket)) ?? "no-ticket",
  }),
})

const byIp = defineMiddleware({ server: rateLimit({ limit: 30, window: 300, key: "ip" }) })

export const startTotp = defineHandler({
  route: "/auth/totp/start",
  method: "POST",
  middleware: [requireUser],
  async handler(_, { context }) {
    const user = await findUserById(context.user.id)
    if (!user) throw createError({ status: 401, message: "Unauthorized" })
    const { secret, uri } = createTotp({ label: user.email })
    await updateUser(user.id, { pendingTotp: await seal(secret, { purpose: SECRET }) })
    return { uri }
  },
})

export const confirmTotp = defineHandler({
  route: "/auth/totp/confirm",
  method: "POST",
  middleware: [requireUser, bySession],
  async handler({ code }: { code: string }, { event, context }) {
    const user = await findUserById(context.user.id)
    const secret = user?.pendingTotp ? await unseal<string>(user.pendingTotp, { purpose: SECRET }) : undefined
    if (!user || !secret || !(await verifyTotp(event, secret, code)))
      throw createError({ status: 400, message: "That code is not right" })
    const { codes, hashes } = await createRecoveryCodes()
    await updateUser(user.id, { totpSecret: user.pendingTotp, pendingTotp: undefined, recoveryHashes: hashes })
    return { recoveryCodes: codes }
  },
})

async function spendRecoveryCode(user: UserRecord, code: string): Promise<boolean> {
  const hashes = user.recoveryHashes ?? []
  const at = await matchRecoveryCode(code, hashes)
  return at !== -1 && (await spendRecoveryHash(user.id, hashes[at]!))
}

export const secondFactor = defineHandler({
  route: "/auth/totp/verify",
  method: "POST",
  middleware: [byIp, byTicket],
  async handler({ ticket, code }: { ticket: string; code: string }, { event }) {
    const user = await findUserById((await ticketUser(ticket)) ?? "")
    const secret = user?.totpSecret ? await unseal<string>(user.totpSecret, { purpose: SECRET }) : undefined
    if (!user || !secret) throw createError({ status: 401, message: "Sign in again" })
    if (!(await verifyTotp(event, secret, code)) && !(await spendRecoveryCode(user, code)))
      throw createError({ status: 401, message: "That code is not right" })
    await setUserSession(event, { user: { id: user.id, name: user.name, role: user.role }, loggedInAt: Date.now() })
    return { ok: true }
  },
})
