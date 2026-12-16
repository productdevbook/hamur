import scripts from "@hamur/scripts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [scripts({ globals: { support: "/global.js", chat: ["/chat.js", { trigger: "server" }] } })],
}))
