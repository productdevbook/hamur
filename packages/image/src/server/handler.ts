import { defineHandler } from "hamur/server"
import { answerImage } from "./answer.ts"

export const imageEndpoint = defineHandler({
  route: "/_hamur/image/**:path",
  method: "GET",
  raw: true,
  handler: (_, { event }) => answerImage(event),
})
