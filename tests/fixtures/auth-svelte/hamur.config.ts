import auth from "@hamur/auth"

export default {
  framework: "svelte",
  modules: [auth],
  routeRules: { "/cached": { swr: 60 }, "/static": { prerender: true } },
}
