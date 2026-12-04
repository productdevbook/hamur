import { defineConfig } from "hamur"
import auth from "@hamur/auth"

export default defineConfig({
  framework: "react",
  modules: [auth],
  auth: {
    session: {
      name: "hamur-auth",
      cookie: { domain: "example.com" },
    },
  },
})
