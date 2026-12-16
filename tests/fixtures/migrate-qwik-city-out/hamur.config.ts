import { defineConfig } from "hamur";

export default defineConfig(() => ({
  framework: "qwik",
  app: {
    trailingSlash: "always",
  },
}));
