import css from "@hamur/css"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "svelte",
  use: [css()],
}))
