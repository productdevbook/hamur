// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  modules: ["@nuxt/image", "@nuxtjs/color-mode", ["@nuxt/ui", { fonts: false }], "@nuxt/image"],
  ui: { colors: { primary: "green" } },
  app: {
    head: { title: "Movies" },
    pageTransition: { name: "page", mode: "out-in" },
  },
  runtimeConfig: {
    apiKey: process.env.API_KEY,
  },
  nitro: {
    preset: "bun",
  },
  colorMode: { classSuffix: "" },
});
