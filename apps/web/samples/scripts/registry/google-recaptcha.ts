import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      googleRecaptcha: { siteKey: "6LcExample0123456789abcdefghijklmnopqrst" },
    },
  }),
  ],
});
