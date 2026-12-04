export default {
  framework: "react",
  routeRules: { "/_hamur/components/**": { swr: 60, bodyLimit: 4096 } },
}
