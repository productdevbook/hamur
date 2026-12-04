import { defineDatabaseClient } from "@hamur/db/server"

interface D1Answer {
  success: boolean
  errors: Array<{ message: string }>
  result: Array<{ results?: Record<string, unknown>[]; meta: { changes: number; last_row_id: number } }>
}

export default defineDatabaseClient(() => {
  const { CF_ACCOUNT_ID, CF_D1_ID, CF_API_TOKEN } = process.env
  if (!CF_ACCOUNT_ID || !CF_D1_ID || !CF_API_TOKEN) throw new Error("Set CF_ACCOUNT_ID, CF_D1_ID and CF_API_TOKEN")
  const url = `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/d1/database/${CF_D1_ID}/query`
  return {
    async query(text, params) {
      const response = await fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${CF_API_TOKEN}`, "content-type": "application/json" },
        body: JSON.stringify({ sql: text, params }),
      })
      const answer = (await response.json()) as D1Answer
      if (!answer.success)
        throw new Error(answer.errors.map((error) => error.message).join("; ") || `D1 answered ${response.status}`)
      const last = answer.result.at(-1)
      return { rows: last?.results ?? [], changes: last?.meta.changes ?? 0, lastInsertId: last?.meta.last_row_id }
    },
  }
})
