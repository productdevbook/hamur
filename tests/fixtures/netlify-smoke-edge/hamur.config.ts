export default {
  framework: "html",
  netlify: { edge: true },
  routeRules: {
    "/about": { prerender: true },
  },
}
