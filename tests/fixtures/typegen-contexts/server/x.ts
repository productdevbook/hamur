import { defineHandler } from "hamur/server"
import { greet } from "#shared/util.ts"

export const hello = defineHandler({
  route: "/api/hello",
  method: "GET",
  handler: async () => ({ message: greet("server"), size: Bun.file("package.json").size }),
})
