import { definePlugin, defineServer } from "hamur/server"
import { unwatchDecisions, watchAuthz } from "./authz.ts"
import { unwatchMounts, watchMounts } from "./storage.ts"

export {
  devtoolsAuthzDecisions,
  devtoolsAuthzExplain,
  devtoolsStorageItem,
  devtoolsStorageKeys,
  devtoolsStorageMounts,
  devtoolsUnknown,
} from "./routes.ts"

export default defineServer({
  plugins: [
    definePlugin((server) => {
      watchMounts()
      watchAuthz()
      server.hooks.hook("close", () => {
        unwatchMounts()
        unwatchDecisions()
      })
    }),
  ],
})
