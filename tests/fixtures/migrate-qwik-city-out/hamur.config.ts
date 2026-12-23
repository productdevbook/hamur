import { defineConfig } from "hamur";

export default defineConfig(() => ({
  framework: "qwik",
  app: {
    head: { htmlAttrs: { lang: "en-us" } },
    trailingSlash: "always",
  },
}));
