import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  prerender: { onUnseenRoutes: "ignore", onMissingId: "warn" },
}))
