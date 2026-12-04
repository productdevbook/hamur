import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      googleAnalytics: { id: "G-ABCDEF1234" },
    },
  },
});
