import { consumeAuthToken, createAuthToken, setUserSession } from "@hamur/auth/server"
import { defineHandler, getQuery, getRequestURL, readFormData } from "hamur/server"
import { sendMail } from "./mailer.ts"
import { totpTicket } from "./totp.ts"
import { findUserByEmail, listUserRecords } from "./users.ts"

const isAppPath = (path: unknown): path is string =>
  typeof path === "string" && /^\/(?![/\\])/.test(path) && !/[\x00-\x1f\x7f]/.test(path)

const ORIGIN = "https://app.example"

const TOKEN = /^[\w.-]{1,4096}$/

export const sendLink = defineHandler({
  route: "/auth/link/send",
  method: "POST",
  async handler({ email, next }: { email: string; next?: string }, { event }) {
    const user = await findUserByEmail(email)
    if (user) {
      const token = await createAuthToken(event, {
        purpose: "magic-link",
        data: { userId: user.id, next: isAppPath(next) ? next : "/" },
      })
      await sendMail(user.email, "Your sign-in link", `Sign in: ${ORIGIN}/auth/link?token=${encodeURIComponent(token)}`)
    }
    return { sent: true }
  },
})

export const confirmLink = defineHandler({
  route: "/auth/link",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    const token = String(getQuery(event).token ?? "")
    const field = TOKEN.test(token) ? token : ""
    return new Response(
      `<!doctype html><form method="post"><input type="hidden" name="token" value="${field}"><button>Sign in</button></form>`,
      {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          "referrer-policy": "no-referrer",
        },
      },
    )
  },
})

export const consumeLink = defineHandler({
  route: "/auth/link",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const token = String((await readFormData(event)).get("token") ?? "")
    const { userId, next } = await consumeAuthToken<{ userId: string; next: string }>(event, token, "magic-link")
    const user = (await listUserRecords()).find((record) => record.id === userId)
    if (!user) return new Response("Unknown user", { status: 400 })
    if (user.totpSecret) return Response.json({ ticket: await totpTicket(user.id) })
    await setUserSession(event, { user: { id: user.id, name: user.name, role: user.role }, loggedInAt: Date.now() })
    return Response.redirect(new URL(next, getRequestURL(event)), 303)
  },
})
