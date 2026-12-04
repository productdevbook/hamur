import { defineConfig } from "hamur"
import icon from "@hamur/icon"

export default defineConfig({
  framework: "react",
  modules: [icon],
  icon: { size: "1.25em", mode: "svg", aliases: { logo: "brand:logo", home: "mdi:home" } },
})
