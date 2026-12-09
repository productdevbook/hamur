import { defineHandler } from "hamur/server"

export const k74Hidden = defineHandler({ method: "GET", handler: () => "k74-hidden-definition-text" })
