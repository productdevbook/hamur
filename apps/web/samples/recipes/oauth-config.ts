import { defineConfig, env } from "hamur"
import auth from "@hamur/auth"

export default defineConfig(() => ({
  framework: "react",
  use: [
    auth({
      oauth: { github: { clientId: env("GITHUB_CLIENT_ID"), clientSecret: env("GITHUB_CLIENT_SECRET") } },
    }),
  ],
}))
