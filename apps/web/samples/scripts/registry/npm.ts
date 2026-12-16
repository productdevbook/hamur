import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      npm: { packageName: "lodash", file: "dist/lodash.min.js" },
    },
  }),
  ],
});
