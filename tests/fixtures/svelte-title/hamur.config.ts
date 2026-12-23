import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "svelte",
  app: { head: { title: "Site", titleTemplate: "%s · Shop" } },
}))
