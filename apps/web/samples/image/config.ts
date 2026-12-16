import { defineConfig } from "hamur"
import image from "@hamur/image"

export default defineConfig(() => ({
  framework: "react",
  use: [
    image({
      format: ["webp"],
      quality: 75,
      widths: [320, 640, 960, 1280, 1920],
      domains: ["images.example.com", "https://cms.example.com/uploads/**"],
      presets: { avatar: { modifiers: { width: 64, height: 64, fit: "outside" } } },
    }),
  ],
}))
