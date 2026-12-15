import { expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { defineMiddleware } from "../app/server-function.ts"
import { defineHandler, runServerFunction } from "../runtime/function.ts"
import { after, endRequest } from "./after.ts"
import { sharedRequestContext, type RequestStore } from "./context.ts"
import { createEvent } from "./event.ts"
import { withIdentity } from "./identity.ts"

const context = sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!
const asBo = defineMiddleware({ server: ({ event, next }) => withIdentity(event, { user: "bo" }, () => next()) })
const newEvent = () => createEvent(new Request("http://localhost/"))

test("event.context has the identity's values for its call only, also while two calls overlap", async () => {
  const event = newEvent()
  event.context.user = "ada"
  const gate = Promise.withResolvers<void>()
  const reads = async () => [event.context.user, await gate.promise.then(() => event.context.user)]
  const inside = defineHandler({ middleware: [asBo], handler: reads })
  const outside = defineHandler({ handler: reads })
  const answers = context.run({ event }, () => Promise.all([inside(), outside()]))
  gate.resolve()
  expect(await answers).toEqual([
    ["bo", "bo"],
    ["ada", "ada"],
  ])
  expect(event.context.user).toBe("ada")
})

test("a write to an identity's value stays in its call and is read there", async () => {
  const event = newEvent()
  const write = defineHandler({
    middleware: [asBo],
    handler: () => {
      event.context.user = "cy"
      return event.context.user
    },
  })
  const read = defineHandler({ handler: () => event.context.user ?? null })
  expect(await context.run({ event }, async () => [await write(), await read()])).toEqual(["cy", null])
})

test("a stream and an after task keep the identity of the call that made them", async () => {
  const event = newEvent()
  const seen: unknown[] = []
  const stream = defineHandler({
    middleware: [asBo],
    async *handler() {
      after(event, () => void seen.push(event.context.user))
      yield event.context.user
      yield event.context.user
    },
  })
  after(event, () => void seen.push(event.context.user))
  const source = (await runServerFunction(stream as never, undefined, event)) as AsyncIterable<unknown>
  for await (const user of source) seen.push(user)
  endRequest(event)
  await new Promise((resolve) => setTimeout(resolve, 10))
  expect(seen).toEqual(["bo", "bo", undefined, "bo"])
})

test("withIdentity outside a request context throws a coded error", () => {
  const script = `import { createEvent } from "${import.meta.resolve("./event.ts")}"
import { withIdentity } from "${import.meta.resolve("./identity.ts")}"
try {
  withIdentity(createEvent(new Request("http://localhost/")), {}, () => 1)
} catch (error) {
  console.log(error.code, error.message)
}`
  const run = Bun.spawnSync([process.execPath, "-e", script])
  expect(run.stdout.toString()).toStartWith(
    "HAMUR_E2289 HAMUR_E2289 an access token needs the request context: server.asyncContext: true",
  )
})
