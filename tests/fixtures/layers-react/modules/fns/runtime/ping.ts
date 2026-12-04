import { defineHandler } from "hamur/server"

export const ping = defineHandler({
  handler: () => ({ from: "module", mark: "MODULE_FUNCTION_HANDLER" }),
})
