import { Pool } from "pg"
import { defineDatabaseClient } from "@hamur/db/server"

export default defineDatabaseClient(() => {
  const pool = new Pool({ connectionString: process.env.ANALYTICS_URL })
  const on = (q: Pick<Pool, "query">) => async (text: string, params: unknown[]) => {
    const result = await q.query(text, params)
    const last = Array.isArray(result) ? result.at(-1) : result
    return { rows: last?.rows ?? [], changes: last?.rowCount ?? 0 }
  }
  return {
    query: on(pool),
    async reserve() {
      const connection = await pool.connect()
      return { query: on(connection), release: (error?: Error) => connection.release(error) }
    },
    end: () => pool.end(),
  }
})
