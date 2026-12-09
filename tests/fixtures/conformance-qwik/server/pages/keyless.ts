import { defineHandler } from "hamur/server"

export const pickKeyless = defineHandler({
  handler: (input: { which?: string }) => ({ which: input.which ?? "" }),
})
