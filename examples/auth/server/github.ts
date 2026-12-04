import { oauthGitHub, setUserSession } from "@hamur/auth/server"
import { defineHandler, deleteCookie, getQuery, getSignedCookie, sendRedirect, setCookie } from "hamur/server"
import { findById, newHandle, save } from "./users.ts"

const NEXT = "login-next"

const isAppPath = (path: unknown): path is string =>
  typeof path === "string" && /^\/(?![/\\])/.test(path) && !/[\x00-\x1f\x7f]/.test(path)

const github = oauthGitHub({
  async onSuccess(event, { user }) {
    const id = `github:${String(user.id)}`
    const name = String(user.login)
    const account = (await findById(id)) ?? { id, name, email: `${id}@users.invalid`, handle: newHandle() }
    await save(account)
    await setUserSession(event, { user: { id: account.id, name: account.name } })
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
