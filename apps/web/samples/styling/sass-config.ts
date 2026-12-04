import { defineConfig } from "hamur"
import css from "@hamur/css"

export default defineConfig({
  framework: "react",
  modules: [css],
  cssCompilers: {
    sass: { additionalData: '@use "#app/styles/vars" as *;', loadPaths: ["styles"] },
  },
})
