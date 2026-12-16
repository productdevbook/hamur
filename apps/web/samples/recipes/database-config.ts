import { defineConfig } from "hamur"
import db from "@hamur/db"

export default defineConfig(() => ({
  framework: "react",
  use: [db({ migrate: "start" })],
}))
