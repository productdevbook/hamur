import type { HamurEvent } from "hamur/server"

const store = {
  get: async (_key: string): Promise<Blob | undefined> => undefined,
  allow(key: string, event: HamurEvent): boolean {
    return key.startsWith(`${event.url.hostname}/`)
  },
}

export default store
