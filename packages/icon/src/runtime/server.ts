import { definePlugin } from "hamur/app"
import { loadServerCollections } from "./bundle.ts"

/** The server app plugin reads the icon server bundle once per process, before the first render needs it. */
export default definePlugin(async () => {
  await loadServerCollections()
})
