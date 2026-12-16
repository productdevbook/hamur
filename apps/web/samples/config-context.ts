import { defineConfig } from "hamur"

export default defineConfig(({ mode, command, dev, test }) => ({
  framework: "react",
  app: { head: { title: dev ? "Shop (dev)" : "Shop" } },
  runtimeConfig: { public: { mode, command: command ?? "code", test } },
}))
