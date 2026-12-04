import pwa from "@hamur/pwa"

export default {
  framework: "html",
  preset: "static",
  modules: [pwa],
  serviceWorker: { generate: "precache" },
  app: {
    manifest: {
      name: "PWA Fixture",
      short_name: "PWA",
      id: "/",
      start_url: "/",
      theme_color: "#102030",
      background_color: "#ffffff",
    },
  },
  pwa: { icons: { source: "app/icon.png" } },
}
