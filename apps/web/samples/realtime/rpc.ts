import { defineHandler } from "hamur/server"
import { schema } from "./schema.ts"

const operands = schema<{ a: number; b: number }>((value) => {
  const { a, b } = (value ?? {}) as { a?: unknown; b?: unknown }
  return typeof a === "number" && typeof b === "number"
    ? { value: { a, b } }
    : { issues: [{ message: "a and b must be numbers" }] }
})

const add = defineHandler({
  input: operands,
  handler: ({ a, b }) => a + b,
})

export const rpc = defineHandler({ route: "/rpc", jsonRpc: { methods: { add }, maxBatchSize: 50 } })

export const rpcSocket = defineHandler({
  route: "/rpc/ws",
  websocket: { origin: "same" },
  jsonRpc: { methods: { add } },
})
