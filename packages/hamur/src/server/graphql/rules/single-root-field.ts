import type { FieldNode, SelectionSetNode } from "../ast.ts"
import type { ObjectType } from "../schema.ts"
import { isCompositeType, type ValidationContext } from "../validation-context.ts"

export const section = "5.2.4.1"

export function check(context: ValidationContext): void {
  const root = context.schema.roots.subscription
  for (const operation of context.operations) {
    if (operation.operation !== "subscription") continue
    const label = operation.name ? `Subscription "${operation.name.value}"` : "Anonymous Subscription"
    const fields = new Map<string, FieldNode[]>()
    collect(context, label, root, operation.selectionSet, fields, new Set())
    const keys = [...fields.keys()]
    if (keys.length === 0) {
      context.report(section, `${label} must select exactly one top level field.`, [operation.selectionSet])
    } else if (keys.length > 1) {
      const extra = keys.slice(1).flatMap((key) => fields.get(key)!)
      context.report(section, `${label} must select only one top level field.`, extra)
    }
    for (const nodes of fields.values()) {
      for (const node of nodes) {
        if (node.name.value.startsWith("__")) {
          context.report(section, `${label} must not select an introspection top level field.`, [node])
        }
      }
    }
  }
}

function collect(
  context: ValidationContext,
  label: string,
  root: ObjectType | undefined,
  set: SelectionSetNode,
  fields: Map<string, FieldNode[]>,
  visited: Set<string>,
): void {
  for (const selection of set.selections) {
    for (const directive of selection.directives) {
      if (directive.name.value === "skip" || directive.name.value === "include") {
        context.report(
          section,
          `${label} must not use the @${directive.name.value} directive in the root selection set.`,
          [directive],
        )
      }
    }
    if (selection.kind === "Field") {
      const key = selection.alias?.value ?? selection.name.value
      const list = fields.get(key)
      if (list) list.push(selection)
      else fields.set(key, [selection])
    } else if (selection.kind === "FragmentSpread") {
      if (visited.has(selection.name.value)) continue
      visited.add(selection.name.value)
      const fragment = context.fragment(selection.name.value)
      if (!fragment || !applies(context, root, fragment.typeCondition.name.value)) continue
      collect(context, label, root, fragment.selectionSet, fields, visited)
    } else {
      if (selection.typeCondition && !applies(context, root, selection.typeCondition.name.value)) continue
      collect(context, label, root, selection.selectionSet, fields, visited)
    }
  }
}

function applies(context: ValidationContext, root: ObjectType | undefined, conditionName: string): boolean {
  if (!root) return true
  if (root.name === conditionName) return true
  const condition = context.schema.getType(conditionName)
  return isCompositeType(condition) && condition.kind !== "object" && context.schema.isSubType(condition, root)
}
