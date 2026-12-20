/// <reference path="../env.d.ts" />
import { connection } from "#hamur/cms/publish"
import { adminPath, baseURL } from "#hamur/cms/tenancy"
import { useDatabase } from "@hamur/db/server"
import { defineTenantSource } from "hamur/server"
import { createGate } from "./request.ts"
import { siteDatabases } from "./site-databases.ts"
import { createCmsTenantSource } from "./tenants.ts"

export default defineTenantSource({
  ...createCmsTenantSource({ database: () => useDatabase(connection) }),
  gate: createGate({ baseURL, adminPath, dev: Boolean(import.meta.dev), problemOf: siteDatabases.problemOf }),
})
