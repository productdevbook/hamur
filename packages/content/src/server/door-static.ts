import { defineServer } from "hamur/server"
import { installStore } from "./install.ts"

export default defineServer({ plugins: [installStore] })
