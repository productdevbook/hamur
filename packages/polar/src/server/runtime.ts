/// <reference path="../env.d.ts" />
import { polar } from "#hamur/polar/access"
import { meters, products } from "#hamur/polar/config"
import { customerFile, sessionUser } from "#hamur/polar/customer"
import { useDatabase } from "@hamur/db/server"
import { createAccess } from "./access.ts"
import { readState } from "./read-state.ts"

export const access = createAccess({
  server: polar.server,
  names: { products, meters },
  customerFile,
  sessionUser,
  database: () => useDatabase(),
  read: (id) => readState(polar, id),
  now: () => Date.now(),
})
