import { defineHandler } from "hamur/server"
import { greeting, greetParams } from "./utils/schema.ts"

export const getApiGreetName = defineHandler({
  route: "/api/greet/:name",
  method: "GET",
  meta: { summary: "Greet by name" },
  input: greetParams,
  output: greeting,
  handler(params) {
    return { message: `Hello ${params.name}` }
  },
})
