import { defineConfig } from "hamur"
import alpine from "@hamur/alpine"

export default defineConfig({
  framework: "html",
  modules: [alpine],
  alpine: { entrypoint: "./app/alpine.ts" },
})
