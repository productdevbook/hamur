import devtools from "@hamur/devtools"
import icon from "@hamur/icon"
import image from "@hamur/image"
import fonts from "@hamur/fonts"
import seo from "@hamur/seo"
import i18n from "@hamur/i18n"
import css from "@hamur/css"
import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "angular",
  use: [
    devtools(),
    icon({ customCollections: [{ prefix: "brand", dir: "./app/assets/icons" }] }),
    image(),
    fonts(),
    seo(),
    i18n({ locales: ["en", "fr"], defaultLocale: "en" }),
    css(),
    db({ migrate: "start", connections: { default: { connector: "bun-sqlite", path: ".data/playground.sqlite" } } }),
  ],
  site: { url: "https://playground.example" },
  app: { head: { titleTemplate: "%s · Hamur Angular" } },
  server: { graphql: true },
  islands: true,
  routeRules: {
    "/rules/old": { redirect: "/rules" },
    "/rules/cached": { headers: { "x-hamur-playground": "route-rules" }, swr: 30 },
  },
}))
