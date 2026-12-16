import adapter from "./adapter/module.ts"

export default {
  framework: "dom",
  use: [adapter()],
  app: { head: { titleTemplate: "%s · Conformance" } },
}
