import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      linkedinInsight: { id: "1234567" },
    },
  }),
  ],
});
