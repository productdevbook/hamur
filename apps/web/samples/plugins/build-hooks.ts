import { defineConfig } from "hamur"

export default defineConfig({
  framework: "html",
  hooks: {
    "pages:extend": (routes) => {
      for (const route of routes) console.log(route.path)
    },
    "prerender:routes": (routes) => void routes.add("/offline"),
    "build:done": ({ report }) => console.log(report),
  },
})
