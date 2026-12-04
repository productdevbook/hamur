import { defineServer } from "hamur/server"
import { tenant } from "./http/tenant.ts"

export default defineServer({ middleware: [tenant] })
