import { defineConfig } from "hamur";
import scripts from "@hamur/scripts";

export default defineConfig({
  framework: "react",
  modules: [scripts],
  scripts: {
    registry: {
      googleMaps: { apiKey: "AIzaSyExample0123456789abcdefghijklmnop" },
    },
  },
});
