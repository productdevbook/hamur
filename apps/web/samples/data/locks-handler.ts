import { createError, defineHandler, withLock } from "hamur/server"

declare function rebuildSite(): Promise<{ pages: number }>

export const rebuild = defineHandler({
  route: "/api/admin/rebuild",
  method: "POST",
  async handler() {
    const result = await withLock("rebuild", rebuildSite, { ttl: 300, storage: "locks" })
    if (!result.ran) throw createError({ status: 409, message: "A rebuild is already running" })
    return result.value
  },
})
