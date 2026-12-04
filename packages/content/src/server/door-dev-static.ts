import { defineServer } from "hamur/server"
import { installStore } from "./install.ts"

export { contentRefresh } from "./refresh.ts"

export default defineServer({ plugins: [installStore] })
