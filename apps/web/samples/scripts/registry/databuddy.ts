import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      databuddy: { clientId: "abc123def456" },
    },
  }),
  ],
});
