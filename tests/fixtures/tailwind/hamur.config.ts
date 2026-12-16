import tailwind from "@hamur/tailwind"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [tailwind()],
}))
