import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: { head: { titleTemplate: "%s | Static errors" } },
}))
