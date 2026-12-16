import css from "@hamur/css"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [
    css({
      less: { loadPaths: ["styles-root"], additionalData: "@d: green;" },
      stylus: { loadPaths: ["styles-root"], additionalData: "d = green" },
    }),
  ],
}))
