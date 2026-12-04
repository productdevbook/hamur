import order from "./modules/order.ts"
import fns from "./modules/fns/module.ts"
import door from "./modules/door/module.ts"

export default {
  framework: "react",
  extends: ["./layers/base"],
  modules: [order, fns, door],
  runtimeConfig: { public: { owner: "app", site: "app", layerOnly: "app-key" } },
}
