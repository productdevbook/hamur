import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      crisp: { id: "00000000-0000-4000-8000-000000000000" },
    },
  }),
  ],
});
