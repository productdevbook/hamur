import scripts from "@hamur/scripts"

export default {
  framework: "react",
  use: [scripts({ globals: { support: "/global.js", chat: ["/chat.js", { trigger: "server" }] } })],
}
