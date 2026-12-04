import { defineConfig } from "hamur"
import auth from "@hamur/auth"

export default defineConfig({
  framework: "react",
  modules: [auth],
  auth: { redirect: { login: "/login", home: "/dashboard" } },
})
