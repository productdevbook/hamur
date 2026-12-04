import { defineHandler, type StandardSchemaV1 } from "hamur/server"

function shape<T>(check: (value: unknown) => boolean): StandardSchemaV1<T> {
  return {
    "~standard": {
      version: 1,
      vendor: "fixture",
      validate: (value) => (check(value) ? { value: value as T } : { issues: [{ message: "invalid" }] }),
    },
  }
}

const text = shape<{ text: string }>((value) => typeof (value as { text?: unknown } | null)?.text === "string")
const reply = shape<{ text: string; at: number }>(() => true)
const count = shape<{ count: number }>(() => true)

export const chat = defineHandler({
  route: "/api/chat",
  websocket: {
    schema: { message: text, send: reply },
    message(peer, message) {
      peer.send({ text: message.text, at: Date.now() })
      // @ts-expect-error `at` is a number
      peer.send({ text: message.text, at: "now" })
    },
  },
})

export const room = defineHandler({
  route: "/ws/:room",
  websocket: {
    schema: { send: count },
    open: (peer) => peer.send({ count: peer.peers.size }),
  },
})

const looseHooks = { schema: { message: text }, message() {} }

export const loose = defineHandler({ route: "/ws/**:rest", websocket: looseHooks })

export const plain = defineHandler({
  route: "/ws/plain/:id",
  websocket: {
    message(peer, message) {
      peer.send(typeof message === "string" ? message : message.byteLength.toString())
    },
  },
})
