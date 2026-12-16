import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  buildDir: "generated",
  typescript: { typedPaths: true },
}))
