export default {
  framework: "svelte",
  routeRules: { "/_hamur/components/**": { swr: 60, bodyLimit: 4096 } },
}
