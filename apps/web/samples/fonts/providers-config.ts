import { defineConfig } from "hamur"
import fonts from "@hamur/fonts"

export default defineConfig(() => ({
  framework: "react",
  use: [
    fonts({
      priority: ["local", "npm", "bunny", "google", "adobe"],
      providers: {
        fontshare: false,
        adobe: { options: { id: "abc1def" } },
        "brand-cdn": "./app/fonts/brand-cdn.ts",
      },
      families: [{ name: "Brand Sans", provider: "brand-cdn", weights: [400, 700] }],
    }),
  ],
}))
