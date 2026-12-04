import { defineServer } from "hamur/server"
import { mailPlugin } from "./plugin.ts"

export default defineServer({ plugins: [mailPlugin] })
