import { defineHandler } from "hamur/server"
import { answerMiss } from "./miss-answer.ts"

export const imageMiss = defineHandler({
  route: "/_hamur/image/**:path",
  method: "GET",
  raw: true,
  handler: (_, { event }) => answerMiss(event),
})
