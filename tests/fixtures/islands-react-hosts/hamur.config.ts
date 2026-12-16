import base from "./layers/base/hamur.config.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [base()],
  experimental: { islandLibraries: ["vue", "svelte", "solid", "angular", "preact", "html"] },
}))
