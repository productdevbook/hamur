import { requireUserSession } from "@hamur/auth/server"
import { useBlob } from "@hamur/blob/server"
import { useDatabase } from "@hamur/db/server"
import { useTranslation } from "@hamur/i18n/server"
import { getImage } from "@hamur/image/server"
import { sendMail } from "@hamur/mail/server"
import { notify } from "@hamur/notifications/server"
import { defineHandler } from "hamur/server"

export const session = defineHandler({
  route: "/api/session",
  method: "GET",
  raw: true,
  handler: async (_, { event }) => ({ user: (await requireUserSession(event)).user }),
})

export const stored = defineHandler({
  route: "/api/blob",
  method: "GET",
  raw: true,
  async handler() {
    await useBlob().put("probe.txt", "stored")
    return { size: (await useBlob().head("probe.txt"))?.size }
  },
})

export const counted = defineHandler({
  route: "/api/db",
  method: "GET",
  raw: true,
  handler: async () => ({ rows: await useDatabase().sql<{ answer: number }>`select 41 + 1 as answer` }),
})

export const locale = defineHandler({
  route: "/api/locale",
  method: "GET",
  raw: true,
  handler: async (_, { event }) => ({ locale: (await useTranslation(event)).locale }),
})

export const picture = defineHandler({
  route: "/api/image",
  method: "GET",
  raw: true,
  handler: () => ({ url: getImage("/dot.png", { width: 64 }).url }),
})

export const mailed = defineHandler({
  route: "/api/mail",
  method: "GET",
  raw: true,
  handler: async () => ({ id: (await sendMail({ to: "ada@example.com", subject: "Hi", html: "<p>Hi</p>" })).id }),
})

export const notified = defineHandler({
  route: "/api/notify",
  method: "GET",
  raw: true,
  async handler() {
    await notify({ type: "User", id: "7", email: "ada@example.com" }, "hello", { name: "Ada" })
    return { notified: true }
  },
})
