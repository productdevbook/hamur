import { defineConfig } from "hamur"
import auth from "@hamur/auth"
import mail from "@hamur/mail"

export default defineConfig({
  framework: "react",
  modules: [auth, mail],
  site: { url: "https://app.example", name: "Example" },
  mail: { from: "Example <hello@app.example>" },
  auth: {
    email: {
      "magic-link": { page: "/sign-in/link", subject: "Your sign-in link" },
      "password-reset": { ttl: 1800 },
    },
  },
  $development: { site: { url: "http://localhost:3000" } },
})
