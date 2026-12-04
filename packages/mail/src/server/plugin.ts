import { definePlugin } from "hamur/server"
import { setServerHooks } from "./hooks.ts"

export const mailPlugin = definePlugin((server) => setServerHooks(server.hooks))
