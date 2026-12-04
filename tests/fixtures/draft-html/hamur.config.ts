export default {
  framework: "html",
  runtimeConfig: { draftSecret: "fixture-draft-secret-0123456789abcdef" },
  routeRules: { "/blog/**": { swr: 3600 } },
}
