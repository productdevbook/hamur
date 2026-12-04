import { defineConfig } from "hamur"
import css from "@hamur/css"

export default defineConfig({
  framework: "react",
  modules: [css],
  cssCompilers: { postcss: false },
})
