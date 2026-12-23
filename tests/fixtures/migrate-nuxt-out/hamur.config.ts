import image from "@hamur/image";
import { defineConfig } from "hamur";

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineConfig(() => ({
  use: [image()],
  app: {
    head: { title: "Movies" },
    pageTransition: { name: "page", mode: "out-in" },
  },
  runtimeConfig: {
    apiKey: process.env.API_KEY,
  },
  routeRules: {
    "/films/**": { redirect: { to: "/movies/**", status: 301 } },
  },
  preset: "bun",
}));
