import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  runtimeConfig: { turnstileSecretKey: env("TURNSTILE_SECRET_KEY") },
}))
