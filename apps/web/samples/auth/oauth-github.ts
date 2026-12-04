import { oauthGitHub, setUserSession } from "@hamur/auth/server"
import { defineHandler, deleteCookie, getQuery, getSignedCookie, sendRedirect, setCookie } from "hamur/server"

const NEXT = "login-next"

const isAppPath = (path: unknown): path is string =>
  typeof path === "string" && /^\/(?![/\\])/.test(path) && !/[\x00-\x1f\x7f]/.test(path)

const github = oauthGitHub({
  async onSuccess(event, { user, tokens }) {
    await setUserSession(event, {
      user: { id: String(user.id), name: String(user.login), role: "member" },
      secure: { accessToken: tokens.access_token },
      loggedInAt: Date.now(),
    })
    const next = await getSignedCookie(event, NEXT)
    deleteCookie(event, NEXT)
    return sendRedirect(event, isAppPath(next) ? next : "/")
  },
})

export const githubLogin = defineHandler({
  route: "/auth/github",
  method: "GET",
  raw: true,
  handler(input, ctx) {
    const { code, error, redirect } = getQuery(ctx.event)
    if (code === undefined && error === undefined) {
      setCookie(ctx.event, NEXT, isAppPath(redirect) ? redirect : "/", {
        signed: true,
        httpOnly: true,
        secure: true,
        sameSite: "lax",
        maxAge: 600,
      })
    }
    return github(input, ctx)
  },
})
