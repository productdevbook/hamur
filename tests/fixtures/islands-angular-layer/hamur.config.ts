import examples from "./examples/hamur.config.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [examples()],
  experimental: { islandLibraries: ["angular"] },
}))
