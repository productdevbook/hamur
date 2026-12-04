import { defineServer } from "hamur/server"
import { installStore } from "./install.ts"

export { contentQuery } from "./endpoint.ts"
export { contentRefresh } from "./refresh.ts"

export default defineServer({ plugins: [installStore] })
