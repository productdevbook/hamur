import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      mixpanel: { token: "0123456789abcdef0123456789abcdef" },
    },
  }),
  ],
});
