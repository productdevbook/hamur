import { defineConfig } from "hamur"
import auth from "@hamur/auth"
import mail from "@hamur/mail"

export default defineConfig(({ dev }) => ({
  framework: "react",
  use: [
    auth({
      email: {
        "magic-link": { page: "/sign-in/link", subject: "Your sign-in link" },
        "password-reset": { ttl: 1800 },
      },
    }),
    mail({ from: "Example <hello@app.example>" }),
  ],
  site: { url: dev ? "http://localhost:3000" : "https://app.example", name: "Example" },
}))
