import { requireUserSession } from "@hamur/auth/server"
import { listNotifications, markNotificationsRead } from "@hamur/notifications/server"
import { cursorInput, defineHandler, type HamurEvent } from "hamur/server"
import { schema } from "./schema.ts"

async function recipient(event: HamurEvent) {
  const { user } = await requireUserSession(event)
  return { type: "User", id: user.id }
}

export const inbox = defineHandler({
  input: cursorInput(),
  handler: async (page, { event }) => listNotifications(await recipient(event), page),
})

export const markRead = defineHandler({
  method: "POST",
  input: schema<{ ids: "all" | string[] }>((value) => {
    const { ids } = (value ?? {}) as { ids?: unknown }
    if (ids === "all") return { ids }
    if (Array.isArray(ids) && ids.length <= 100 && ids.every((id) => typeof id === "string"))
      return { ids: ids as string[] }
    return 'ids must be "all" or a list of at most 100 ids'
  }),
  handler: async ({ ids }, { event }) => markNotificationsRead(await recipient(event), ids),
})
