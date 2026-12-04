import { defineServer } from "hamur/server"
import { mark } from "./server-middleware.ts"
import plugin from "./server-plugin.ts"

export { getModule, getSecret, postModule } from "./handler.ts"

export default defineServer({ plugins: [plugin], middleware: [mark] })
