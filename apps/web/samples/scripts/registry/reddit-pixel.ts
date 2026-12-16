import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      redditPixel: { id: "t2_abc123" },
    },
  }),
  ],
});
