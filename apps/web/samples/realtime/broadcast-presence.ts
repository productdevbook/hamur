import { defineHandler, presence, type HamurEvent } from "hamur/server"
import { schema } from "./schema.ts"

declare function currentUser(event: HamurEvent): Promise<{ id: string; name: string }>

const roomInput = schema<{ room: string }>((value) => {
  const { room } = (value ?? {}) as { room?: unknown }
  return typeof room === "string" && room
    ? { value: { room } }
    : { issues: [{ message: "room is required", path: ["room"] }] }
})

export const whoIsHere = defineHandler({
  live: true,
  input: roomInput,
  authorize: { action: "view", resource: (input) => ({ type: "Room", id: input.room }) },
  async *handler({ room }, { event, signal }) {
    const user = await currentUser(event)
    const member = { id: user.id, data: { name: user.name } }
    for await (const members of presence(`room:${room}`, member, { signal })) yield members
  },
})
