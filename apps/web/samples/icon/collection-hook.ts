import { defineConfig } from "hamur"
import icon from "@hamur/icon"

export default defineConfig(() => ({
  framework: "react",
  use: [icon()],
  hooks: {
    "icon:collections": (collections) => {
      collections.brand = {
        prefix: "brand",
        width: 24,
        height: 24,
        icons: { logo: { body: '<path fill="currentColor" d="M2 2h20v20H2z"/>' } },
      }
    },
  },
}))
