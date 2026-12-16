import order from "./modules/order.ts"
import fns from "./modules/fns/module.ts"
import door from "./modules/door/module.ts"
import base from "./layers/base/hamur.config.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  use: [base(), order(), fns(), door()],
  runtimeConfig: { public: { owner: "app", site: "app", layerOnly: "app-key" } },
}))
