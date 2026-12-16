import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  devServer: { hydrationMismatch: "overlay" },
  debug: { hooks: true },
}))
