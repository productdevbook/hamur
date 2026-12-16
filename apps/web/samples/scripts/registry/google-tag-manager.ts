import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      googleTagManager: { id: "GTM-ABC1234" },
    },
  }),
  ],
});
