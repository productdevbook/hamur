import tailwindcss from "@tailwindcss/postcss"
import { defineConfig } from "hamur"
import css from "@hamur/css"

export default defineConfig(() => ({
  framework: "react",
  use: [css({ postcss: { plugins: [tailwindcss({ base: import.meta.dir })] } })],
}))
