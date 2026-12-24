import { requireUser } from "@hamur/auth/middleware"
import { requireAccess } from "@hamur/polar/middleware"
import { defineServer } from "hamur/server"

export { getMyBilling, manage } from "./account.ts"
export { readHandbook } from "./handbook.ts"
export { listReports } from "./reports.ts"
export { logIn, logOut } from "./session.ts"
export { buyHandbook, buyPro, listProducts } from "./shop.ts"

export default defineServer({
  middleware: [
    { route: "/account/**", handler: requireUser },
    { route: "/reports/**", handler: requireAccess("pro") },
    { route: "/handbook/**", handler: requireAccess("handbook") },
  ],
})
