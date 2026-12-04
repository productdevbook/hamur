import { createError, defineHandler, getQuery, getRouterParam, publish } from "hamur/server"
import type { StandardSchemaV1 } from "hamur/server"

interface Message {
  name: string
  text: string
}

const ROOM = /^[a-z0-9-]{1,32}$/
const KEPT = 20
const history = new Map<string, Message[]>()

function roomOf(value: unknown): string {
  if (typeof value !== "string" || !ROOM.test(value))
    throw createError({ status: 400, message: "A room is 1 to 32 characters of a-z, 0-9 and -" })
  return value
}

const incoming: StandardSchemaV1<unknown, Message> = {
  "~standard": {
    version: 1,
    vendor: "websocket-chat",
    validate(value) {
      const { name, text } = (value ?? {}) as Partial<Record<keyof Message, unknown>>
      if (typeof name !== "string" || !name.trim() || name.length > 24)
        return { issues: [{ message: "A name of 1 to 24 characters is required", path: ["name"] }] }
      if (typeof text !== "string" || !text.trim() || text.length > 500)
        return { issues: [{ message: "A text of 1 to 500 characters is required", path: ["text"] }] }
      return { value: { name: name.trim(), text: text.trim() } }
    },
  },
}

type Outgoing = Message | { error: string }

const outgoing: StandardSchemaV1<Outgoing, Outgoing> = {
  "~standard": { version: 1, vendor: "websocket-chat", validate: (value) => ({ value: value as Outgoing }) },
}

export const chat = defineHandler({
  route: "/api/chat/:room",
  websocket: {
    schema: { message: incoming, send: outgoing },
    upgrade: (event) => {
      roomOf(getRouterParam(event, "room"))
    },
    open: (peer) => peer.subscribe(roomOf(peer.params.room)),
    async message(peer, message) {
      const room = roomOf(peer.params.room)
      const kept = [...(history.get(room) ?? []), message].slice(-KEPT)
      history.set(room, kept)
      await publish(room, message)
    },
    error: (peer, error) => peer.send({ error: error instanceof Error ? error.message : "Bad message" }),
  },
})

export const loadRoom = defineHandler({
  method: "GET",
  handler: (_, { event }) => {
    const room = roomOf(getQuery(event).room ?? "lobby")
    return { room, messages: history.get(room) ?? [] }
  },
})
