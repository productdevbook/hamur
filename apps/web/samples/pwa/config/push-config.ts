import { defineConfig, env } from "hamur"
import { fs } from "hamur/storage"
import pwa from "@hamur/pwa"

export default defineConfig(() => ({
  framework: "react",
  use: [pwa()],
  storage: {
    push: fs({ base: ".data/push" }),
  },
  runtimeConfig: {
    vapid: {
      subject: "mailto:you@example.com",
      publicKey: env("VAPID_PUBLIC_KEY"),
      privateKey: env("VAPID_PRIVATE_KEY"),
    },
  },
}))
