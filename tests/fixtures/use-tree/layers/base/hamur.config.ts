import { defineConfig } from "hamur"
import shared from "../shared/hamur.config.ts"
import feed from "../../modules/feed.ts"

export default defineConfig(() => ({
  use: [shared(), feed({ title: "Base" })],
  runtimeConfig: { public: { layer: "base" } },
}))
