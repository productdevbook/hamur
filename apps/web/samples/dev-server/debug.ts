import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  debug: { hooks: true, modules: true },
}))
