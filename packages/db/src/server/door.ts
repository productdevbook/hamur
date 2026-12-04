import { defineServer } from "hamur/server"
import { dbPlugin } from "./plugin.ts"

export default defineServer({ plugins: [dbPlugin] })
