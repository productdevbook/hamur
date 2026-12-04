import { oauthGitHub, setUserSession } from "@hamur/auth/server"
import { defineHandler } from "hamur/server"

export const github = defineHandler({
  route: "/auth/github",
  method: "GET",
  raw: true,
  handler: oauthGitHub({
    async onSuccess(event, { user }) {
      await setUserSession(event, { user: { id: String(user.id), name: String(user.login) } })
    },
  }),
})
