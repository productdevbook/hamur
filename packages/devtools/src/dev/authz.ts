import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import type { HamurContext } from "hamur/kit"

type State = NonNullable<HamurContext["authz"]>
type Policy = State["policies"][number]["policy"]

interface TypeLike {
  readonly kind: string
  readonly name?: string
  readonly element?: TypeLike
  readonly attributes?: ReadonlyMap<string, { readonly type: TypeLike; readonly required: boolean }>
}

/** One policy of the compiled set. */
export interface PolicyRow {
  id: string
  effect: "permit" | "forbid"
  principal: string
  action: string
  resource: string
  template: boolean
  /** As the build's messages name it: from the app root, or absolute outside it. */
  file: string
  line: number
  column: number
  text: string
}

/** An entity type. */
export interface EntityTypeRow {
  name: string
  attributes: Array<{ name: string; type: string; required: boolean }>
  /** Every type it is in, transitively. */
  parents: string[]
  tags?: string
  enum?: string[]
}

/** An action. */
export interface ActionRow {
  name: string
  groups: string[]
  appliesTo?: { principals: string[]; resources: string[]; context: string }
}

export interface PoliciesAnswer {
  policies: PolicyRow[]
  entityTypes: EntityTypeRow[]
  actions: ActionRow[]
}

/** The tab is shown when the app or a layer has a `server/policies/` folder. */
export function hasPolicies(options: Pick<HamurContext["options"], "serverDir" | "layers">): boolean {
  return [options.serverDir, ...options.layers.map((layer) => layer.serverDir)].some((dir) =>
    existsSync(join(dir, "policies")),
  )
}

function typeText(type: TypeLike): string {
  switch (type.kind) {
    case "bool":
      return "Bool"
    case "long":
      return "Long"
    case "string":
      return "String"
    case "set":
      return `Set<${typeText(type.element!)}>`
    case "record": {
      const parts = [...type.attributes!].map(
        ([name, { type: attribute, required }]) => `${name}${required ? "" : "?"}: ${typeText(attribute)}`,
      )
      return parts.length ? `{ ${parts.join(", ")} }` : "{}"
    }
    default:
      return type.name!
  }
}

const uid = (target: { kind: string; type?: string; id?: string; name?: string }): string =>
  target.kind === "slot" ? target.name! : `${target.type}::${JSON.stringify(target.id)}`

function headText(scope: Policy["principal"]): string {
  if (scope.kind === "any") return "any"
  if (scope.kind === "eq") return `== ${uid(scope.entity)}`
  if (scope.kind === "in") return `in ${uid(scope.entity)}`
  return `is ${scope.type}${scope.in ? ` in ${uid(scope.in)}` : ""}`
}

function actionText(scope: Policy["action"]): string {
  if (scope.kind === "any") return "any"
  if (scope.kind === "eq") return `== ${uid(scope.entity)}`
  return `in [${scope.entities.map(uid).join(", ")}]`
}

/** The lines of a policy: from its first line to the line before the next policy of the file, trailing blank and comment lines dropped. */
export function policyText(lines: readonly string[], line: number, next: number | undefined): string {
  const end = next !== undefined && next > line ? next - 1 : next === undefined ? lines.length : line
  const kept = lines.slice(line - 1, end)
  while (kept.length > 1 && /^\s*(\/\/.*)?$/.test(kept[kept.length - 1]!)) kept.pop()
  return kept.join("\n")
}

/** The compiled policies, schema and actions of `state`; empty without one. */
export async function policiesAnswer(state: HamurContext["authz"]): Promise<PoliciesAnswer> {
  if (!state) return { policies: [], entityTypes: [], actions: [] }
  const texts = new Map<string, string[]>()
  for (const { file, shown } of state.files) texts.set(shown, (await readFile(file, "utf8")).split(/\r?\n/))
  const starts = new Map<string, number[]>()
  for (const { policy } of state.policies)
    starts.set(
      policy.loc.file,
      [...(starts.get(policy.loc.file) ?? []), policy.loc.line].sort((a, b) => a - b),
    )
  return {
    policies: state.policies.map(({ id, policy }) => {
      const { file, line, column } = policy.loc
      const after = starts.get(file)?.find((start) => start > line)
      return {
        id,
        effect: policy.effect,
        principal: headText(policy.principal),
        action: actionText(policy.action),
        resource: headText(policy.resource),
        template: policy.template,
        file,
        line,
        column,
        text: policyText(texts.get(file) ?? [], line, after),
      }
    }),
    entityTypes: [...state.schema.entityTypes.values()].map((type) => ({
      name: type.name,
      attributes: [...type.attributes].map(([name, { type: attribute, required }]) => ({
        name,
        type: typeText(attribute),
        required,
      })),
      parents: [...type.ancestors].sort(),
      ...(type.tags ? { tags: typeText(type.tags) } : {}),
      ...(type.enum ? { enum: [...type.enum] } : {}),
    })),
    actions: Object.entries(state.actions).map(([name, action]) => {
      const applies = state.schema.actions.get(`${action.type}::${JSON.stringify(action.id)}`)?.appliesTo
      return {
        name,
        groups: action.groups.map(({ type, id }) => `${type}::${JSON.stringify(id)}`),
        ...(applies
          ? {
              appliesTo: {
                principals: [...applies.principals],
                resources: [...applies.resources],
                context: typeText(applies.context),
              },
            }
          : {}),
      }
    }),
  }
}
