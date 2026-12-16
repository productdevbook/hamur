import devtools from "@hamur/devtools"
import icon from "@hamur/icon"
import image from "@hamur/image"
import fonts from "@hamur/fonts"
import seo from "@hamur/seo"
import ogImage from "@hamur/og-image"
import scripts from "@hamur/scripts"
import content from "@hamur/content"
import i18n from "@hamur/i18n"
import css from "@hamur/css"
import db from "@hamur/db"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [
    devtools(),
    icon({ customCollections: [{ prefix: "brand", dir: "./app/assets/icons" }] }),
    image(),
    fonts(),
    seo(),
    ogImage(),
    scripts(),
    content(),
    i18n({ locales: ["en", "fr"], defaultLocale: "en" }),
    css(),
    db({ migrate: "start", connections: { default: { connector: "bun-sqlite", path: ".data/playground.sqlite" } } }),
  ],
  site: { url: "https://playground.example" },
  app: { head: { titleTemplate: "%s · Hamur React" } },
  server: { openapi: { info: { title: "Hamur React playground", version: "1.0.0" } } },
  islands: true,
  routeRules: {
    "/rules/old": { redirect: "/rules" },
    "/rules/cached": { headers: { "x-hamur-playground": "route-rules" }, swr: 30 },
  },
}))
