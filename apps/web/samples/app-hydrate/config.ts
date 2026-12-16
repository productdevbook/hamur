import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: { hydrate: "islands" },
}))
