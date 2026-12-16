import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "svelte",
  routeRules: { "/_hamur/components/**": { swr: 60, bodyLimit: 4096 } },
}))
