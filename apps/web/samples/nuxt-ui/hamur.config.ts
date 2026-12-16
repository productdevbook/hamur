import { defineConfig } from "hamur"
import fonts from "@hamur/fonts"
import tailwind from "@hamur/tailwind"
import { nuxtUi } from "./app/nuxt-ui/plugin.ts"

export default defineConfig(() => ({
  framework: "vue",
  use: [tailwind(), fonts({ defaults: { weights: [400, 500, 600, 700] } })],
  build: {
    plugins: [
      await nuxtUi({
        icon: { clientBundle: { scan: true } },
        ui: { colors: { primary: "green", neutral: "zinc" } },
      }),
    ],
  },
}))
