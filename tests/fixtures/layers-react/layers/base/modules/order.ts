import { defineModule, updateRuntimeConfig, useHamur } from "hamur/kit"

export default defineModule({
  meta: { name: "base-order" },
  setup() {
    const order = (useHamur().options.runtimeConfig.public.order as string[] | undefined) ?? []
    updateRuntimeConfig({ public: { order: [...order, "base"] } })
  },
})
