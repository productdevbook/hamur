import { defineConfig } from "hamur"
import tailwind from "@hamur/tailwind"

export default defineConfig(() => ({
  framework: "react",
  use: [tailwind()],
}))
