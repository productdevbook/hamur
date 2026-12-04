import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      snapchatPixel: { id: "123e4567-e89b-42d3-a456-426614174000" },
    },
  },
});
