import { defineConfig, env } from "hamur"
import auth from "@hamur/auth"

export default defineConfig(() => ({
  framework: "react",
  use: [
    auth({
      oauth: {
        github: {
          clientId: env("GITHUB_CLIENT_ID"),
          clientSecret: env("GITHUB_CLIENT_SECRET"),
          redirectURL: "https://app.example/auth/github",
        },
        microsoft: { tenant: "organizations" },
        auth0: { domain: "example.eu.auth0.com" },
      },
    }),
  ],
}))
