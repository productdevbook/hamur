import adapter from "./adapter/module.ts"

export default {
  framework: "dom",
  modules: [adapter],
  app: { head: { titleTemplate: "%s · Conformance" } },
}
