import scripts from "@hamur/scripts"

export default {
  framework: "react",
  use: [scripts({ registry: { plausibleAnalytics: { domain: "example.com" } } })],
}
