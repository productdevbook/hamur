import { defineConfig } from "hamur"
import auth from "@hamur/auth"

export default defineConfig({
  framework: "react",
  modules: [auth],
  auth: { session: { maxAge: 60 * 60 * 24 * 14 }, redirect: { login: "/login", home: "/" } },
})
