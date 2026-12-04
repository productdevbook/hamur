export default {
  framework: "react",
  app: { head: { title: "Static app" } },
  runtimeConfig: { public: { site: "static" } },
  prerender: { errorPages: [404, 500] },
  routeRules: { "/old": { redirect: { to: "/about", status: 301 } } },
}
