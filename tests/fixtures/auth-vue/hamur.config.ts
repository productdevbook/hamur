import auth from "@hamur/auth"

export default {
  framework: "vue",
  use: [auth()],
  routeRules: { "/cached": { swr: 60 }, "/static": { prerender: true } },
}
