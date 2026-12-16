import css from "@hamur/css"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [css({ sass: { loadPaths: ["styles-root"] } })],
}))
