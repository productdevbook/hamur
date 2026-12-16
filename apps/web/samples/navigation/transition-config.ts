import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: {
    pageTransition: { name: "page", mode: "out-in" },
  },
}))
