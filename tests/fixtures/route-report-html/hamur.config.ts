export default {
  framework: "html",
  preset: "node",
  routeRules: {
    "/about": { prerender: true },
    "/cached": { swr: 60 },
    "/spa": { ssr: false },
    "/free": { scripts: false },
    "/old": { redirect: "/about" },
  },
}
