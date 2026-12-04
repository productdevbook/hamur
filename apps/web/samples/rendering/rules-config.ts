import { defineConfig } from "hamur"

export default defineConfig({
  framework: "react",
  experimental: { islands: true },
  app: { htmlLimitedBots: /facebookexternalhit|Slackbot|Twitterbot/i, streamTimeout: 5000 },
  routeRules: {
    "/report/**": { stream: false },
    "/account/**": { ssr: false },
    "/docs/**": { prerender: true, ensureStatic: true },
    "/news/**": { swr: 60 },
    "/legal/**": { scripts: false },
    "/product/**": { prerender: "shell" },
  },
})
