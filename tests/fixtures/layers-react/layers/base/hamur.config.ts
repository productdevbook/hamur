import order from "./modules/order.ts"
import { defineConfig } from "hamur"

export default defineConfig(() => ({
  use: [order()],
  runtimeConfig: {
    public: { owner: "base", layerMark: "BASE_LAYER_CONFIG", theme: "from-base", site: "layer", layerOnly: "base" },
  },
}))
