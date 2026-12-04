import { defineHandler } from "hamur/server"

export const plainRead = defineHandler({
  method: "GET",
  handler: (name: string) => `plain ${name}`,
})

export const postRead = defineHandler({
  handler: (id: number) => ({ id }),
})
