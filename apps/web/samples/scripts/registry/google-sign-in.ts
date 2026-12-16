import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      googleSignIn: { clientId: "1234567890-abc.apps.googleusercontent.com" },
    },
  }),
  ],
});
