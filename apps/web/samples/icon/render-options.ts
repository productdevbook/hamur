import { defineConfig } from "hamur"
import icon from "@hamur/icon"

export default defineConfig(() => ({
  framework: "react",
  use: [icon({ size: "1.25em", mode: "svg", aliases: { logo: "brand:logo", home: "mdi:home" } })],
}))
