import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      posthog: { apiKey: "phc_abc123", region: "eu" },
    },
  },
});
