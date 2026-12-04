import { createError, defineHandler, seal, unseal } from "hamur/server"

interface Invite {
  email: string
  team: string
}

export const invite = defineHandler({
  method: "POST",
  async handler({ email, team }: Invite) {
    const token = await seal({ email, team }, { purpose: "invite", ttl: 60 * 60 * 24 * 3 })
    return { link: `https://app.example/join?token=${token}` }
  },
})

export const join = defineHandler({
  method: "POST",
  async handler({ token }: { token: string }) {
    const invite = await unseal<Invite>(token, { purpose: "invite" })
    if (!invite) throw createError({ status: 400, message: "This invite has expired" })
    return { team: invite.team }
  },
})
