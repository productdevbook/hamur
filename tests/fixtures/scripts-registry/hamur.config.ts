import scripts from "@hamur/scripts"

export default {
  framework: "react",
  modules: [scripts],
  scripts: { registry: { plausibleAnalytics: { domain: "example.com" } } },
}
