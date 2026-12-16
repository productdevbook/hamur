import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "node",
  app: { baseURL: "/shop/", trailingSlash: "redirect", head: { titleTemplate: "%s · Shop" } },
  routeRules: {
    "/old/:id": { redirect: { to: "/product/:id", status: 301 } },
    "/product/**": { prerender: true },
    "/account/**": { ssr: false },
  },
}))
