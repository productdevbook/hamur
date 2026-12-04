import auth from "@hamur/auth"

export default {
  framework: "vue",
  modules: [auth],
  routeRules: { "/cached": { swr: 60 }, "/static": { prerender: true } },
}
