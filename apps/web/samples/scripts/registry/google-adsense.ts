import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      googleAdsense: { client: "ca-pub-1234567890123456" },
    },
  },
});
