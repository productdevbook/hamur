import { addRouteRules, defineModule } from "../../../../packages/hamur/src/kit/index.ts"

export default defineModule({
  meta: { name: "conformance-demo" },
  setup() {
    addRouteRules({ "/demo-module": { headers: { "x-demo-module": "on" } } })
  },
})
