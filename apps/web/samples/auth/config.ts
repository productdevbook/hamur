import { defineConfig } from "hamur"
import auth from "@hamur/auth"

export default defineConfig(() => ({
  framework: "react",
  use: [
    auth({
      session: { maxAge: 60 * 60 * 24 * 30, idleTimeout: 60 * 60 * 24 * 7 },
      loadStrategy: "server-first",
      redirect: { login: "/login", home: "/" },
      webauthn: { rpID: "example.com", rpName: "Example" },
    }),
  ],
}))
