import { defineConfig } from "hamur"
import css from "@hamur/css"

export default defineConfig(() => ({
  framework: "react",
  use: [css({ postcss: false })],
}))
