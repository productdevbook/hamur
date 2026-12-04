import { expect } from "bun:test"
import type { CaseResolvers, ExpectedError } from "./execution-types.ts"

export interface SubscriptionCase {
  section: string
  name: string
  schema: string
  resolvers: () => CaseResolvers
  query: string
  variables?: Record<string, unknown>
  /** The execution results of the response stream, in order. */
  results?: Array<{ data: unknown; errors?: ExpectedError[] }>
  /** CreateSourceEventStream raised a request error: the result has this error and no `data`. */
  requestError?: ExpectedError
  /** The source stream completed with this error after `results`. */
  rejects?: string
  /** Read this many results, then cancel the response stream. */
  cancelAfter?: number
  verify?: () => void
  /** Compared with graphql-js too; off where graphql-js words a message differently. */
  oracle?: boolean
}

let log: string[] = []

const chat = `
type Query { ok: Boolean }
type Subscription { newMessage(roomId: Int!): Message }
type Message { sender: String! text: String }
`

async function* messages(list: Array<Record<string, unknown>>) {
  try {
    for (const message of list) yield message
  } finally {
    log.push("source closed")
  }
}

function endless(): AsyncIterableIterator<unknown> {
  let n = 0
  return {
    [Symbol.asyncIterator]() {
      return this
    },
    next: async () => ({ done: false, value: { tick: ++n } }),
    return: async () => {
      log.push("return")
      return { done: true, value: undefined }
    },
  }
}

const cases: SubscriptionCase[] = [
  {
    section: "6.2.3",
    name: "each source event is executed with the selection set (Example NewMessages)",
    schema: chat,
    resolvers: () => {
      log = []
      return {
        Subscription: {
          newMessage: {
            subscribe: (_: unknown, { roomId }: { roomId: number }) => {
              log.push(`room ${roomId}`)
              return messages([
                { newMessage: { sender: "Hagrid", text: "You're a wizard!" } },
                { newMessage: { sender: "Hermione", text: "It's leviOsa" } },
              ])
            },
          },
        },
      }
    },
    query: "subscription NewMessages {\n  newMessage(roomId: 123) {\n    sender\n    text\n  }\n}",
    results: [
      { data: { newMessage: { sender: "Hagrid", text: "You're a wizard!" } } },
      { data: { newMessage: { sender: "Hermione", text: "It's leviOsa" } } },
    ],
    verify: () => expect(log).toEqual(["room 123", "source closed"]),
  },
  {
    section: "6.2.3.1",
    name: "the field's arguments are coerced from the variables before subscribe is called",
    schema: chat,
    resolvers: () => {
      log = []
      return {
        Subscription: {
          newMessage: {
            subscribe: (_: unknown, args: Record<string, unknown>) => {
              log.push(JSON.stringify(args))
              return messages([{ newMessage: { sender: "A", text: null } }])
            },
          },
        },
      }
    },
    query: "subscription ($room: Int!) { newMessage(roomId: $room) { sender text } }",
    variables: { room: 7 },
    results: [{ data: { newMessage: { sender: "A", text: null } } }],
    verify: () => expect(log).toEqual(['{"roomId":7}', "source closed"]),
  },
  {
    section: "6.2.3.1",
    name: "a subscribe resolver that throws is a request error located at the field",
    schema: chat,
    resolvers: () => ({
      Subscription: {
        newMessage: {
          subscribe: () => {
            throw new Error("no such room")
          },
        },
      },
    }),
    query: "subscription {\n  newMessage(roomId: 1) { sender }\n}",
    requestError: { message: "no such room", at: ["newMessage"], path: ["newMessage"] },
  },
  {
    section: "6.1",
    name: "failing to establish the source event stream is a request error: the result has no data",
    schema: chat,
    resolvers: () => ({
      Subscription: {
        newMessage: {
          subscribe: async () => {
            throw new Error("room is closed")
          },
        },
      },
    }),
    query: "subscription { newMessage(roomId: 1) { sender } }",
    requestError: { message: "room is closed", at: ["newMessage"], path: ["newMessage"] },
  },
  {
    section: "6.2.3.1",
    name: "a rejected subscribe is a request error",
    schema: chat,
    resolvers: () => ({
      Subscription: { newMessage: { subscribe: async () => Promise.reject(new Error("later")) } },
    }),
    query: "subscription { newMessage(roomId: 1) { sender } }",
    requestError: { message: "later", at: ["newMessage"], path: ["newMessage"] },
  },
  {
    section: "6.2.3.1",
    name: "a subscribe that returns no event stream is a request error",
    schema: chat,
    resolvers: () => ({
      Subscription: { newMessage: { subscribe: () => "not a stream" } },
    }),
    query: "subscription { newMessage(roomId: 1) { sender } }",
    requestError: {
      message: 'Subscription field must return Async Iterable. Received: "not a stream".',
      at: ["newMessage"],
      path: ["newMessage"],
    },
  },
  {
    section: "6.2.3.2",
    name: "resolve maps each event; without it the event's own field is read under the alias",
    schema: `
      type Query { ok: Boolean }
      type Subscription { count: Int!  raw: Int }
    `,
    resolvers: () => ({
      Subscription: {
        count: { subscribe: () => messages([{ n: 1 }, { n: 2 }]), resolve: (event: { n: number }) => event.n * 10 },
        raw: { subscribe: () => messages([{ raw: 5 }]) },
      },
    }),
    query: "subscription { total: count }",
    results: [{ data: { total: 10 } }, { data: { total: 20 } }],
  },
  {
    section: "6.2.3.2",
    name: "a field error of one event is that event's result; the stream goes on",
    schema: chat,
    resolvers: () => ({
      Subscription: {
        newMessage: {
          subscribe: () => messages([{ newMessage: { sender: null } }, { newMessage: { sender: "B", text: "hi" } }]),
        },
      },
    }),
    query: "subscription {\n  newMessage(roomId: 1) {\n    sender\n    text\n  }\n}",
    results: [
      {
        errors: [
          {
            message: "Cannot return null for non-nullable field Message.sender.",
            at: ["sender"],
            path: ["newMessage", "sender"],
          },
        ],
        data: { newMessage: null },
      },
      { data: { newMessage: { sender: "B", text: "hi" } } },
    ],
  },
  {
    section: "6.2.3.2",
    name: "a source stream that fails completes the response stream with its error",
    schema: chat,
    resolvers: () => ({
      Subscription: {
        newMessage: {
          subscribe: async function* () {
            yield { newMessage: { sender: "A", text: "1" } }
            throw new Error("source broke")
          },
        },
      },
    }),
    query: "subscription { newMessage(roomId: 1) { text } }",
    results: [{ data: { newMessage: { text: "1" } } }],
    rejects: "source broke",
  },
  {
    section: "6.2.3.2",
    name: "cancelling the response stream cancels the source stream",
    schema: `
      type Query { ok: Boolean }
      type Subscription { tick: Int! }
    `,
    resolvers: () => {
      log = []
      return { Subscription: { tick: { subscribe: () => endless() } } }
    },
    query: "subscription { tick }",
    results: [{ data: { tick: 1 } }, { data: { tick: 2 } }],
    cancelAfter: 2,
    verify: () => expect(log).toEqual(["return"]),
  },
]

export default cases
