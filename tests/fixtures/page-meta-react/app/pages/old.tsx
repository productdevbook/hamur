export const meta = { redirect: "/x" }

;(globalThis as { hamurOldPageImported?: boolean }).hamurOldPageImported = true

export default function Old() {
  return <h1>Old page</h1>
}
