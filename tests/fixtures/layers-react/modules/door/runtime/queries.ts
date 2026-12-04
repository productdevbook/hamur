import { defineHandler } from "hamur/server"

export const doorPing = defineHandler({ method: "GET", handler: () => "ping from the module" })
