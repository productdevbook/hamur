import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  use: [
    scripts({
    registry: {
      paypal: { clientId: "AbCdEf0123456789", currency: "EUR" },
    },
  }),
  ],
});
