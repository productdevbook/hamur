import { defineConfig } from "hamur"
import db from "@hamur/db"

export default defineConfig({
  framework: "react",
  modules: [db],
  db: { migrate: "start" },
})
