import { createPool, type Pool, type ResultSetHeader, type RowDataPacket, type ExecuteValues } from "mysql2/promise"
import { defineDatabaseClient } from "@hamur/db/server"

const bound = (value: unknown) =>
  value instanceof Uint8Array
    ? Buffer.from(value.buffer, value.byteOffset, value.byteLength)
    : typeof value === "bigint"
      ? String(value)
      : value

const on = (q: Pick<Pool, "query" | "execute">) => async (text: string, params: unknown[]) => {
  const [result] = params.length
    ? await q.execute<RowDataPacket[] | ResultSetHeader>(text, params.map(bound) as ExecuteValues[])
    : await q.query<RowDataPacket[] | ResultSetHeader>(text)
  return Array.isArray(result)
    ? { rows: result }
    : { rows: [], changes: result.affectedRows, lastInsertId: result.insertId }
}

export default defineDatabaseClient(() => {
  const pool = createPool({ uri: process.env.SHOP_URL, supportBigNumbers: true })
  return {
    query: on(pool),
    async reserve() {
      const connection = await pool.getConnection()
      return {
        query: on(connection),
        release: (error?: Error) => (error ? connection.destroy() : connection.release()),
      }
    },
    end: () => pool.end(),
  }
})
