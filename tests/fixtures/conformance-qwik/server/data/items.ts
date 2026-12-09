import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"
import { calls } from "../utils/k.ts"

export const k72Item = defineHandler({
  method: "GET",
  handler(input: { id: string }) {
    calls.item++
    return { id: input.id }
  },
})

export const k73GoAway = defineHandler({
  method: "GET",
  handler(): string {
    throw redirect("/about")
  },
})
