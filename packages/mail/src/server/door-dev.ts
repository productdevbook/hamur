import { defineServer } from "hamur/server"
import { mailPlugin } from "./plugin.ts"

export { devtoolsMailRender } from "./devtools-routes.ts"

export default defineServer({ plugins: [mailPlugin] })
