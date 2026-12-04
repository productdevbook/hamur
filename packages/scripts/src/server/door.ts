import { definePlugin, defineServer } from "hamur/server"
import { checkGlobals } from "../runtime/globals.ts"

/** A global the env made invalid fails the server's start, not each page. */
export default defineServer({
  plugins: [
    definePlugin((server) => {
      checkGlobals((server.runtimeConfig.public as Record<string, unknown>).scripts)
    }),
  ],
})
