import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      googleRecaptcha: { siteKey: "6LcExample0123456789abcdefghijklmnopqrst" },
    },
  },
});
