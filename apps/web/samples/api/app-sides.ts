import { clientOnly, isomorphic, serverOnly } from "hamur/app"
import { db } from "./app-sides-db.ts"

export const readRows = serverOnly(() => db.query("select * from rows"))

export const focusField = clientOnly((id: string) => document.getElementById(id)?.focus())

export const now = isomorphic({
  server: () => Date.now(),
  client: () => performance.timeOrigin + performance.now(),
})
