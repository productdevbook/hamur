import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "qwik",
  app: { rootAttrs: { class: "flex flex-1 flex-col" } },
}))
