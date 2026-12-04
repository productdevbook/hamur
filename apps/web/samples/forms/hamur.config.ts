import type { HamurConfig } from "hamur"

export default {
  framework: "react",
  server: {
    maxBodySize: 2 * 1024 * 1024,
  },
  build: {
    importProtection: { client: { deny: ["pg", /^@internal\//] } },
  },
} satisfies HamurConfig
