export default {
  framework: "vue",
  routeRules: { "/_hamur/components/**": { swr: 60, bodyLimit: 4096 } },
}
