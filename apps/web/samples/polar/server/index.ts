import { requireAccess } from "@hamur/polar/middleware"
import { defineServer } from "hamur/server"

export { getMyBilling, manage } from "./account.ts"
export { claim } from "./claim.ts"
export { exportReport } from "./exports.ts"
export { buyAsGuest } from "./guest.ts"
export { readHandbook } from "./handbook.ts"
export { deleteAccount } from "./leave.ts"
export { listReports } from "./reports.ts"
export { logIn, logOut } from "./session.ts"
export { buyHandbook, buyPro, listProducts } from "./shop.ts"

export default defineServer({
  middleware: [
    { route: "/reports/**", handler: requireAccess("pro") },
    { route: "/handbook/**", handler: requireAccess("handbook") },
  ],
})
