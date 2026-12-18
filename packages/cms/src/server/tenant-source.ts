/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { useDatabase } from "@hamur/db/server"
import { defineTenantSource } from "hamur/server"
import { createCmsTenantSource } from "./tenants.ts"

export default defineTenantSource(createCmsTenantSource({ database: () => useDatabase(connection) }))
