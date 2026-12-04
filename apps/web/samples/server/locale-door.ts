import { defineServer } from "hamur/server"
import { locale } from "./locale-middleware.ts"

export default defineServer({
  middleware: [locale],
})
