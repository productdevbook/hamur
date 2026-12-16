import auth from "@hamur/auth"

export default {
  framework: "preact",
  use: [auth()],
  routeRules: { "/cached": { swr: 60 }, "/static": { prerender: true } },
}
