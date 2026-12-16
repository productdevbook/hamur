import { defineConfig, env } from "hamur"
import auth from "@hamur/auth"

export default defineConfig(() => ({
  framework: "react",
  use: [
    auth({
      session: { storage: "session" },
      webauthn: { rpID: "localhost", origins: ["http://localhost:3000"] },
      oauth: { github: { clientId: env("GITHUB_CLIENT_ID"), clientSecret: env("GITHUB_CLIENT_SECRET") } },
    }),
  ],
}))
