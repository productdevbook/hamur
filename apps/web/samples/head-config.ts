import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: {
    head: {
      titleTemplate: "%s · My app",
      meta: [{ name: "description", content: "My app" }],
    },
  },
}))
