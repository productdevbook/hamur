// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  modules: ["@nuxt/image", "@nuxtjs/color-mode", ["@nuxt/ui", { fonts: false }], "@nuxt/image", "@pinia/nuxt"],
  devtools: { enabled: true },
  ui: { colors: { primary: "green" } },
  app: {
    head: { title: "Movies" },
    pageTransition: { name: "page", mode: "out-in" },
  },
  runtimeConfig: {
    apiKey: process.env.API_KEY,
  },
  routeRules: {
    "/films/**": { redirect: { to: "/movies/**", statusCode: 301 } },
  },
  nitro: {
    preset: "bun",
  },
  colorMode: { classSuffix: "" },
});
