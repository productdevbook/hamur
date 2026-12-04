declare global {
  /** The authorization schema's entity types and actions, written by typegen to `.hamur/types/authz.d.ts`; empty without a schema. */
  interface HamurAuthz {}
}

export interface EntityRef<T extends string = string> {
  type: T
  id: string
}

type Actions = HamurAuthz extends { actions: infer A } ? A : never

export type ActionName = HamurAuthz extends { actions: infer A } ? keyof A & string : string

export type EntityTypeName = HamurAuthz extends { entities: infer E } ? keyof E & string : string

type ActionPart<A, K extends "principal" | "resource" | "context", Empty> = HamurAuthz extends { actions: unknown }
  ? A extends keyof Actions
    ? Actions[A] extends { [P in K]: infer T }
      ? T
      : never
    : never
  : Empty

export type PrincipalOf<A extends ActionName> = ActionPart<A, "principal", string>

export type ResourceOf<A extends ActionName> = ActionPart<A, "resource", string>

export type ContextOf<A extends ActionName> = ActionPart<A, "context", Record<string, unknown>>

/** Cedar's text of an entity: `Document::"42"`. */
export const formatUid = (uid: EntityRef): string => `${uid.type}::${JSON.stringify(uid.id)}`

/** What the client gets of a principal's decisions, by entity and action; `1` allows. */
export interface AuthzDecisions {
  principal: string | null
  decisions: Record<string, Record<string, 0 | 1>>
}

export function decisionOf(held: AuthzDecisions | undefined, action: string, uid: string): 0 | 1 | undefined {
  const actions = held?.decisions[uid]
  return actions && Object.hasOwn(actions, action) ? actions[action] : undefined
}
