import { defineTask, withLock } from "hamur/server"

declare function reindex(): Promise<number>

export default defineTask({
  description: "Rebuild the search index, never on two instances at once",
  async run(_payload, ctx) {
    const result = await withLock("reindex", async () => ({ indexed: await reindex() }), { ttl: 600 })
    if (!result.ran) ctx.log.info("another run holds the reindex lock; skipping")
    return result.ran ? result.value : null
  },
})
