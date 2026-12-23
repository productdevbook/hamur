/// <reference path="../env.d.ts" />
import { accessToken, meters, products, server } from "#hamur/polar/config"
import { customerFile, sessionUser } from "#hamur/polar/customer"
import { useDatabase } from "@hamur/db/server"
import { createAccess } from "./access.ts"
import { readState } from "./read-state.ts"

export const access = createAccess({
  server,
  names: { products, meters },
  customerFile,
  sessionUser,
  database: () => useDatabase(),
  read: (id) => readState({ server, accessToken }, id),
  now: () => Date.now(),
})
