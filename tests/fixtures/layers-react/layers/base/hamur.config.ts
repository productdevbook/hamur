import order from "./modules/order.ts"

export default {
  modules: [order],
  runtimeConfig: {
    public: { owner: "base", layerMark: "BASE_LAYER_CONFIG", theme: "from-base", site: "layer", layerOnly: "base" },
  },
}
