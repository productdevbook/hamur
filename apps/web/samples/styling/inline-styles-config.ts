import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  build: { inlineStyles: 4096 },
}))
