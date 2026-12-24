import auth from "@hamur/auth"
import blob from "@hamur/blob"
import cms from "@hamur/cms"
import content from "@hamur/content"
import css from "@hamur/css"
import db from "@hamur/db"
import devtools from "@hamur/devtools"
import fonts from "@hamur/fonts"
import i18n from "@hamur/i18n"
import icon from "@hamur/icon"
import image from "@hamur/image"
import mail from "@hamur/mail"
import notifications from "@hamur/notifications"
import ogImage from "@hamur/og-image"
import polar from "@hamur/polar"
import pwa from "@hamur/pwa"
import scripts from "@hamur/scripts"
import seo from "@hamur/seo"
import tailwind from "@hamur/tailwind"
import { fromVite } from "@hamur/vite-compat"
import { defineConfig, env } from "hamur"
import { memory } from "hamur/storage"

export default defineConfig(() => ({
  storage: { session: memory() },
  site: { url: "https://example.com" },
  use: [
    auth(),
    blob(),
    content(),
    css(),
    db({ migrate: "start" }),
    cms(),
    devtools(),
    fonts(),
    i18n({ locales: ["en", "fr"], defaultLocale: "en" }),
    icon({ cssClasses: true, customCollections: [{ prefix: "brand", dir: "./app/assets/icons" }] }),
    image(),
    mail({ from: "App <hello@example.com>", transport: { type: "outbox", dir: ".data/outbox" } }),
    notifications(),
    ogImage(),
    polar({
      products: { handbook: { benefits: ["handbook"] } },
      accessToken: env("POLAR_ACCESS_TOKEN"),
      webhookSecret: env("POLAR_WEBHOOK_SECRET"),
    }),
    pwa(),
    scripts({ globals: { probe: ["/probe.js", { trigger: "server" }] } }),
    seo(),
    tailwind(),
    fromVite({
      name: "probe",
      resolveId: (id: string) => (id === "virtual:probe" ? "\0virtual:probe" : undefined),
      load: (id: string) => (id === "\0virtual:probe" ? 'export default "from a Vite plugin"' : undefined),
    }),
  ],
}))
