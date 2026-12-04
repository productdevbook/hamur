import { defineHandler } from "hamur/server"

export const saveSubmit = defineHandler({
  handler: (input: { title: string }) => ({ saved: input.title }),
})
