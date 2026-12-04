import { defineHandler } from "hamur/server"
import { schema } from "./schema.ts"

declare function count(room: string): Promise<number>
declare function changes(room: string, signal: AbortSignal): AsyncIterable<void>

const roomInput = schema<{ room: string }>((value) => {
  const { room } = (value ?? {}) as { room?: unknown }
  return typeof room === "string" && room
    ? { value: { room } }
    : { issues: [{ message: "room is required", path: ["room"] }] }
})

export const visitors = defineHandler({
  live: true,
  input: roomInput,
  timeout: 10,
  async *handler({ room }, { signal }) {
    yield await count(room)
    for await (const _ of changes(room, signal)) yield await count(room)
  },
})

export async function watch(): Promise<() => void> {
  const query = visitors({ room: "lobby" })
  const first = await query
  console.log(first, query.connected, query.error)
  return query.subscribe((value) => console.log("now", value, query.current))
}
