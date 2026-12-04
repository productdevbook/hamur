import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      umamiAnalytics: { websiteId: "d9b3f6f1-2a4c-4f0e-8d57-3c9e1a7b2f10" },
    },
  },
});
