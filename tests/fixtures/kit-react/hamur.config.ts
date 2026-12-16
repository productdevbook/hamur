import hello from "./modules/hello/module.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [hello({ greeting: "Hello from the module", mark: "CONFIG_KEY_MARK" })],
  app: { head: { title: "App title" } },
  runtimeConfig: { public: { theme: "app" } },
}))
