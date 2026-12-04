import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      cloudflareWebAnalytics: { token: "0123456789abcdef0123456789abcdef" },
    },
  },
});
