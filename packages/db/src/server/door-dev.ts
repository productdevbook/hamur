import { defineServer } from "hamur/server"
import { dbPlugin } from "./plugin.ts"

export { devtoolsDbMigrations, devtoolsDbQuery, devtoolsDbRows, devtoolsDbTables } from "./devtools-routes.ts"

export default defineServer({ plugins: [dbPlugin] })
