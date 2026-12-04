import scripts from "@hamur/scripts"

export default {
  framework: "react",
  modules: [scripts],
  scripts: { globals: { support: "/global.js", chat: ["/chat.js", { trigger: "server" }] } },
}
