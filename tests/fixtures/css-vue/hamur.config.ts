import css from "@hamur/css"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "vue",
  use: [css()],
}))
