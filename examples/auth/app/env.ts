import { defineEnv } from "hamur"

export default defineEnv({
  GITHUB_CLIENT_ID: { default: "", description: "Client ID of the GitHub OAuth app" },
  GITHUB_CLIENT_SECRET: { default: "", description: "Client secret of the GitHub OAuth app" },
})
