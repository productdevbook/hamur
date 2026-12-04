import { defineHandler } from "hamur/server"
import type { HamurEvent } from "hamur/server"

interface Env {
  CACHE: {
    get(key: string): Promise<string | null>
    put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>
  }
  ENVIRONMENT: string
}

const bindings = (event: HamurEvent): Env => event.runtime.env as unknown as Env

export const visits = defineHandler({
  route: "/api/visits",
  method: "GET",
  async handler(_, { event }) {
    const { CACHE, ENVIRONMENT } = bindings(event)
    const count = Number((await CACHE.get("visits")) ?? 0) + 1
    event.waitUntil(CACHE.put("visits", String(count)))
    return { count, environment: ENVIRONMENT }
  },
})
