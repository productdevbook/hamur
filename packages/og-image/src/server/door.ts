import { defineServer } from "hamur/server"
import { checkSecret } from "./handler.ts"

export { ogImageRoute } from "./handler.ts"

export default defineServer({ plugins: [checkSecret] })
