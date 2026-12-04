import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      tawk: { propertyId: "0123456789abcdef01234567", widgetId: "1abcdefgh" },
    },
  },
});
