import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      tiktokPixel: { id: "C1234567890ABCDEF" },
    },
  }),
  ],
});
