import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  ssr: false,
  app: {
    spaLoadingTemplate: "app/spa-loading-template.html",
    spaLoader: { tag: "div", attrs: { role: "status", "aria-label": "Loading" }, location: "body" },
  },
}))
