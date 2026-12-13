import { defineModule } from "hamur/kit"

declare module "hamur" {
  interface HamurModuleRouteRules {
    /** Log every request under the pattern to the audit table. */
    audit: boolean
  }
}

export default defineModule({
  meta: { name: "audit" },
  routeRuleKeys: {
    audit: {
      check(value, path, problems) {
        if (typeof value !== "boolean") problems.push(`${path} must be a boolean (got ${JSON.stringify(value)})`)
      },
    },
  },
  setup() {
    // a server middleware it adds reads getRouteRules(event).audit, typed boolean | undefined
  },
})
