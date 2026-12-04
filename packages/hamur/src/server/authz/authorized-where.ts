import type { ActionName, ContextOf, ResourceOf } from "../../shared/authz.ts"
import type { HamurEvent } from "../event.ts"
import type { SqlFragment } from "../sql-fragment.ts"
import { keepDecisionUnstored } from "./authorize.ts"
import { authzModules } from "./define.ts"

/** The SQL condition that holds for exactly the rows of `resourceType` on which the request's principal may do `action`. */
export async function authorizedWhere<A extends ActionName>(
  event: HamurEvent,
  action: A,
  resourceType: ResourceOf<A>,
  options: { context?: ContextOf<A>; alias?: string } = {},
): Promise<SqlFragment> {
  keepDecisionUnstored(event)
  const { where } = await authzModules().where!()
  return where(event, action, String(resourceType), options)
}
