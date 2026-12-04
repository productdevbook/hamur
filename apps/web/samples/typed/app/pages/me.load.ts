import { userContext } from "../context.ts"
import type { Route } from "./+types/me"

export const load = ((ctx) => ({ name: ctx.context.get(userContext)?.name })) satisfies Route.Load
