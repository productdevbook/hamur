import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      matomoAnalytics: { matomoUrl: "https://analytics.example.com/", siteId: "1" },
    },
  },
});
