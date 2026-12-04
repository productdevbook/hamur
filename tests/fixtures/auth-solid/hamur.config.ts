import auth from "@hamur/auth"

export default {
  framework: "solid",
  modules: [auth],
  routeRules: { "/cached": { swr: 60 }, "/static": { prerender: true } },
}
