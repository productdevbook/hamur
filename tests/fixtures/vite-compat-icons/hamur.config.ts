import { defineConfig } from "hamur"
import { fromVite } from "@hamur/vite-compat"
import icons from "unplugin-icons/vite"

export default defineConfig(() => ({
  framework: "react",
  use: [fromVite(icons({ compiler: "jsx", jsx: "react", collectionsNodeResolvePath: import.meta.dir }))],
}))
