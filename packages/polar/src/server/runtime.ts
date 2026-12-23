/// <reference path="../env.d.ts" />
import { polar } from "#hamur/polar/access"
import { meters, products as listed } from "#hamur/polar/config"
import { customerFile, sessionUser } from "#hamur/polar/customer"
import { useDatabase } from "@hamur/db/server"
import { createAccess } from "./access.ts"
import { createProducts } from "./products.ts"
import { readState } from "./read-state.ts"
import { callPolar } from "./request.ts"

const shared = {
  server: polar.server,
  names: { products: listed, meters },
  database: () => useDatabase(),
  now: () => Date.now(),
}

export const access = createAccess({
  ...shared,
  customerFile,
  sessionUser,
  read: (id) => readState(polar, id),
})

export const products = createProducts({
  ...shared,
  call: (method, path, options) => callPolar(polar, method, path, options),
})
