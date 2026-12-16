import auth from "@hamur/auth"

export default {
  framework: "svelte",
  use: [auth()],
  routeRules: { "/cached": { swr: 60 }, "/static": { prerender: true } },
}
