import { definePlugin } from "hamur/app"
import { setSearchApp } from "./search-client.ts"

export default definePlugin((app) => setSearchApp(app))
