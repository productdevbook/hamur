import { createError, defineHandler, getQuery, getRouterParam, publish, std } from "hamur/server"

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

const filled = /\S/
const incoming = std.object({
  name: std.string({ max: 24, pattern: filled }),
  text: std.string({ max: 500, pattern: filled }),
})

const outgoing = std.object({
  name: std.optional(std.string()),
  text: std.optional(std.string()),
  error: std.optional(std.string()),
})

export const chat = defineHandler({
  route: "/api/chat/:room",
  websocket: {
    schema: { message: incoming, send: outgoing },
    upgrade: (event) => {
      roomOf(getRouterParam(event, "room"))
    },
    open: (peer) => peer.subscribe(roomOf(peer.params.room)),
    async message(peer, received) {
      const room = roomOf(peer.params.room)
      const message: Message = { name: received.name.trim(), text: received.text.trim() }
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
