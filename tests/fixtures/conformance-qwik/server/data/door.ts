import { fail } from "hamur/app"
import { defineHandler } from "hamur/server"

const SERVER_ONLY = "k74-exported-definition-text"

export const k74Greet = defineHandler({
  method: "GET",
  handler: (input: { name: string }) => ({ greeting: `hello ${input.name}`, length: SERVER_ONLY.length }),
})

export const k74Unreached = defineHandler({ method: "GET", handler: () => "k74-unreached-definition-text" })

export const k75Hello = defineHandler({
  method: "GET",
  route: "/v1/k75/:name",
  handler: (input: { name: string }) => ({ hello: input.name }),
})

export const k76Save = defineHandler({
  handler(input: { name?: string }) {
    if (!input.name) return fail(422, { error: "Name is required" })
    return `Saved ${input.name}`
  },
})
