import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      tiktokPixel: { id: "C1234567890ABCDEF" },
    },
  },
});
