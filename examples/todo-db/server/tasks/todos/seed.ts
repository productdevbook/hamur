import { defineTask } from "hamur/server"
import { useDatabase } from "@hamur/db/server"

export default defineTask({
  description: "Add three example todos when the table is empty",
  async run(_: undefined, ctx) {
    const db = useDatabase()
    const found = await db.first<{ n: number }>`select count(*) as n from todos`
    if (found && found.n > 0) return { inserted: 0 }
    const titles = ["Read the docs", "Run a migration", "Ship it"]
    await db.batch(titles.map((title) => db.run`insert into todos (title) values (${title})`))
    ctx.log.info("seeded", { inserted: titles.length })
    return { inserted: titles.length }
  },
})
