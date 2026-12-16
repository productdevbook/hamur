import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  app: {
    pageTransition: { name: "fade", mode: "out-in" },
    layoutTransition: { name: "slide", duration: { enter: 250, leave: 150 } },
    viewTransition: { types: ["slide"] },
    keepalive: { max: 5 },
    navigation: { pendingMs: 400, pendingMinMs: 300, focus: "heading", scrollKey: "path", repaint: true },
    routeAnnouncer: { politeness: "polite" },
    link: { prefetchOn: "interaction", prefetchDelay: 100, pendingClass: "is-pending", prefetchedClass: "is-ready" },
    speculationRules: { prefetch: "moderate", prerender: false },
  },
  routeRules: {
    "/r/**": { speculation: false },
  },
}))
