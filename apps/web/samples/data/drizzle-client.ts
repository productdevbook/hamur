import { defineDatabaseClient } from "@hamur/db/server"
import { pool } from "./drizzle-pool.ts"

const on = (q: Pick<typeof pool, "query">) => async (text: string, params: unknown[]) => {
  const result = await q.query(text, params)
  const last = Array.isArray(result) ? result.at(-1) : result
  return { rows: last?.rows ?? [], changes: last?.rowCount ?? 0 }
}

export default defineDatabaseClient(() => ({
  query: on(pool),
  async reserve() {
    const connection = await pool.connect()
    return { query: on(connection), release: (error?: Error) => connection.release(error) }
  },
  end: () => pool.end(),
}))
