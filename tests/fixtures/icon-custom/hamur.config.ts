import icon from "@hamur/icon"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  use: [
    icon({
      customCollections: [
        { prefix: "brand", dir: "./app/assets/icons" },
        { prefix: "social", dir: "./app/assets/social", recursive: true },
      ],
    }),
  ],
}))
