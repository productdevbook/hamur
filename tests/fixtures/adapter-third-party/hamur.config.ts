import adapter from "./adapter/module.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "dom",
  use: [adapter()],
  app: { head: { titleTemplate: "%s · Conformance" } },
}))
