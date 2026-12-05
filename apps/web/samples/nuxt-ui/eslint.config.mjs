import { createConfigForNuxt } from "@nuxt/eslint-config"
import nuxtUi from "@nuxt/ui/eslint"

export default createConfigForNuxt({ dirs: { src: ["app"] } }).append(
  ...nuxtUi({
    entryPoint: "app/assets/css/main.css",
    colors: { primary: "green", neutral: "zinc" },
  }),
)
