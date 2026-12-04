import { defineConfig } from "hamur"
import auth from "@hamur/auth"

export default defineConfig({
  framework: "html",
  modules: [auth],
  auth: { redirect: { login: "/login", home: "/dashboard" } },
})
