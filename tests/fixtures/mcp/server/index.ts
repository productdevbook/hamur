import { defineServer } from "hamur/server"
import { gate } from "./deny.ts"

export { leaky, mcp } from "./mcp.ts"

export default defineServer({ middleware: [gate] })
