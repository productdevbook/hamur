import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      leaflet: { version: "1.9.4" },
    },
  }),
  ],
});
