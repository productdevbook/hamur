import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      matomoAnalytics: { matomoUrl: "https://analytics.example.com/", siteId: "1" },
    },
  }),
  ],
});
