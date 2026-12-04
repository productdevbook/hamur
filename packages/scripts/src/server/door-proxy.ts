import { definePlugin, defineServer } from "hamur/server"
import { checkGlobals } from "../runtime/globals.ts"

export { scriptsCollectionProxy } from "./proxy-handler.ts"

/** `door.ts` with the collection proxy; a module has one door, so the build picks this one when the proxy is built. */
export default defineServer({
  plugins: [
    definePlugin((server) => {
      checkGlobals((server.runtimeConfig.public as Record<string, unknown>).scripts)
    }),
  ],
})
