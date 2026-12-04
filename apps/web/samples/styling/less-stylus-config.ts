import { defineConfig } from "hamur"
import css from "@hamur/css"

export default defineConfig({
  framework: "vue",
  modules: [css],
  cssCompilers: {
    less: { additionalData: "@brand: #0b5fff;" },
    stylus: { additionalData: (_source, file) => `file = "${file}"` },
  },
})
