import { defineConfig } from "hamur";

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineConfig({
  compatibilityDate: "2025-07-15",
  modules: ["@nuxt/image", "@nuxtjs/color-mode"],
  app: {
    head: { title: "Movies" },
    pageTransition: { name: "page", mode: "out-in" },
  },
  runtimeConfig: {
    apiKey: process.env.API_KEY,
  },
  colorMode: { classSuffix: "" },
  preset: "bun",
});
