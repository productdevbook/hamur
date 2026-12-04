import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      crisp: { id: "00000000-0000-4000-8000-000000000000" },
    },
  },
});
