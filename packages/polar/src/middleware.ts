import type { FunctionMiddleware } from "hamur/server"
import { accessStep } from "./access-step.ts"
import type { BenefitName } from "./index.ts"

/** Lets a customer with `benefit` through. In a request list a document request of anyone else goes to `polar.redirect.pricing`; every other is a 401 without a customer and a 403 with one. */
export function requireAccess(benefit: BenefitName): FunctionMiddleware {
  const { server } = accessStep
  // The client build drops the `server` part.
  if (!server) return accessStep
  const step: typeof server = (args) => {
    const given = { ...args, benefit }
    return server(given)
  }
  return Object.create(accessStep, { server: { value: step, enumerable: true } }) as FunctionMiddleware
}
