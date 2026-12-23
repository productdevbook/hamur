import { defineServer } from "hamur/server"
import { checkSecrets } from "./plugin.ts"

export default defineServer({ plugins: [checkSecrets] })
