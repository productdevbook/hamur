import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      paypal: { clientId: "AbCdEf0123456789", currency: "EUR" },
    },
  },
});
