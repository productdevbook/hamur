import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: {
    navigation: { focus: "heading" },
    routeAnnouncer: { politeness: "polite" },
  },
}))
