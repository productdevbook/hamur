import { authorize, can, canEach, defineEntities, defineHandler, explain, exposeDecisions } from "hamur/server"
import type {
  ActionName,
  ContextOf,
  EntityData,
  EntityRef,
  EntityTypeName,
  HamurEvent,
  PrincipalOf,
  ResourceOf,
  StandardSchemaV1,
} from "hamur/server"
import { can as clientCan } from "hamur/app"
import type { ActionName as AppActionName, ResourceOf as AppResourceOf } from "hamur/app"

export const stack: ActionName = "stack"
export const group: ActionName = "handle"
// @ts-expect-error an action the schema does not declare
export const typo: ActionName = "stak"
// @ts-expect-error an action the schema does not declare, through hamur/app
export const appTypo: AppActionName = "stak"
export const pallet: ResourceOf<"stack"> = "Pallet"
// @ts-expect-error Warehouse is outside the appliesTo of stack
export const warehouse: ResourceOf<"stack"> = "Warehouse"
// @ts-expect-error Warehouse is outside the appliesTo of stack, through hamur/app
export const appWarehouse: AppResourceOf<"stack"> = "Warehouse"
export const clerk: PrincipalOf<"audit"> = "Clerk"
export const context: ContextOf<"move"> = {}
export const type: EntityTypeName = "Warehouse"
export const owner: HamurAuthz["entities"]["Pallet"]["attrs"]["owner"] = {
  type: "Clerk",
  id: "7",
} satisfies EntityRef<"Clerk">
// @ts-expect-error a Long attribute is not a string
export const weight: HamurAuthz["entities"]["Pallet"]["attrs"]["weight"] = "heavy"
export const clerkData: EntityData<"Clerk"> = { id: "7", attrs: { name: "Ada" }, parents: [{ type: "Role", id: "x" }] }
// @ts-expect-error an attribute of the wrong type
export const badClerk: EntityData<"Clerk"> = { id: "7", attrs: { name: 7 } }
export const entities = defineEntities({ principal: () => null, sources: { Clerk: () => [clerkData] } })
// @ts-expect-error an entity type the schema does not declare
export const typoSource = defineEntities({ principal: () => null, sources: { Clrk: () => [] } })

const event = {} as HamurEvent
const pallet1: EntityRef<"Pallet"> = { type: "Pallet", id: "1" }
const house: EntityRef<"Warehouse"> = { type: "Warehouse", id: "1" }
export const checks = [authorize(event, "stack", pallet1), can(event, "audit", house), explain(event, "move", pallet1)]
export const each = canEach(event, "stack", [pallet1])
export const exposing = exposeDecisions(event, ["stack", "move"], [pallet1])
// @ts-expect-error Warehouse is outside the appliesTo of stack
export const badExposing = exposeDecisions(event, ["stack"], [house])
export const shown: boolean = clientCan("stack", pallet1)
// @ts-expect-error an action the schema does not declare, through hamur/app
export const badShown = clientCan("stak", pallet1)
// @ts-expect-error Warehouse is outside the appliesTo of stack, through hamur/app
export const badShownType = clientCan("stack", house)
// @ts-expect-error an action the schema does not declare
export const badCheck = can(event, "stak", pallet1)
// @ts-expect-error Warehouse is outside the appliesTo of stack
export const badResource = authorize(event, "stack", house)
export const stacked = defineHandler({
  input: {} as StandardSchemaV1<{ id: string }, { id: string }>,
  authorize: { action: "stack", resource: (input) => ({ type: "Pallet", id: input.id }), denyStatus: 404 },
  handler: ({ id }) => id,
})
// @ts-expect-error an action the schema does not declare
export const badAction = defineHandler({ authorize: { action: "stak", resource: () => pallet1 }, handler: () => 1 })
// @ts-expect-error Warehouse is outside the appliesTo of stack
export const badType = defineHandler({ authorize: { action: "stack", resource: () => house }, handler: () => 1 })
