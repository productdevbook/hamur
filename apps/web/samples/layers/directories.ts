import { defineModule, getLayerDirectories } from "hamur/kit"

export default defineModule({
  meta: { name: "layer-report" },
  setup() {
    const [, ...layers] = getLayerDirectories()
    for (const layer of layers) console.log(`${layer.name}: pages ${layer.appPages.join(", ")}, public ${layer.public}`)
  },
})
