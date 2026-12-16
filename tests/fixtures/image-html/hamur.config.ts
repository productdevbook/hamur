import image from "@hamur/image"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  app: { scripts: false },
  use: [
    image({
      quality: 75,
      domains: ["images.example.com"],
      presets: { avatar: { modifiers: { width: 64, height: 64, fit: "outside" } } },
    }),
  ],
}))
