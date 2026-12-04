import { defineServer } from "hamur/server"
import { tenant } from "./tenant.ts"

export default defineServer({ middleware: [tenant] })
