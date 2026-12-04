export default {
  framework: "solid",
  routeRules: { "/_hamur/components/**": { swr: 60, bodyLimit: 4096 } },
}
