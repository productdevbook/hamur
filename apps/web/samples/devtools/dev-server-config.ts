import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  devServer: { console: "warn", logFetches: { fullUrl: true }, slowWarning: 2000, hydrationMismatch: "console" },
}))
