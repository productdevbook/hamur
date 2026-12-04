import { defineConfig } from "hamur"
import css from "@hamur/css"

const brand = {
  postcssPlugin: "brand",
  Declaration: {
    color(declaration: { value: string }) {
      if (declaration.value === "brand") declaration.value = "#0b5fff"
    },
  },
}

export default defineConfig({
  framework: "react",
  modules: [css],
  cssCompilers: { postcss: { plugins: [brand] } },
})
