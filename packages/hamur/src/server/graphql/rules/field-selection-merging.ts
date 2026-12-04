import type { ArgumentNode, FieldNode, SelectionSetNode } from "../ast.ts"
import type { FieldDef, NamedType, TypeRef } from "../schema.ts"
import { namedTypeOf, typeRefToString } from "../values.ts"
import { isCompositeType, printValue, type ValidationContext } from "../validation-context.ts"

export const section = "5.3.2"

interface Entry {
  readonly node: FieldNode
  readonly parentType: NamedType | undefined
  readonly def: FieldDef | undefined
}

type Collected = Map<string, Entry[]>

export function check(context: ValidationContext): void {
  const compared = new Set<string>()
  const ids = new Map<FieldNode, number>()
  const idOf = (node: FieldNode) => {
    let id = ids.get(node)
    if (id === undefined) ids.set(node, (id = ids.size))
    return id
  }

  const collect = (type: NamedType | undefined, set: SelectionSetNode, into: Collected, visited: Set<string>) => {
    for (const selection of set.selections) {
      if (selection.kind === "Field") {
        const key = selection.alias?.value ?? selection.name.value
        const entry = { node: selection, parentType: type, def: context.fieldDef(type, selection.name.value) }
        const list = into.get(key)
        if (list) list.push(entry)
        else into.set(key, [entry])
      } else if (selection.kind === "FragmentSpread") {
        if (visited.has(selection.name.value)) continue
        visited.add(selection.name.value)
        const fragment = context.fragment(selection.name.value)
        if (!fragment) continue
        const target = context.schema.getType(fragment.typeCondition.name.value)
        collect(isCompositeType(target) ? target : undefined, fragment.selectionSet, into, visited)
      } else {
        const target = selection.typeCondition ? context.schema.getType(selection.typeCondition.name.value) : type
        collect(isCompositeType(target) ? target : undefined, selection.selectionSet, into, visited)
      }
    }
  }

  const conflictOf = (a: Entry, b: Entry, exclusiveAbove: boolean): string | undefined => {
    const exclusive =
      exclusiveAbove ||
      (a.parentType !== b.parentType && a.parentType?.kind === "object" && b.parentType?.kind === "object")
    if (!exclusive) {
      if (a.node.name.value !== b.node.name.value) {
        return `"${a.node.name.value}" and "${b.node.name.value}" are different fields`
      }
      if (!sameArguments(a.node.arguments, b.node.arguments)) return "they have differing arguments"
    }
    if (a.def && b.def && typesConflict(context, a.def.type, b.def.type)) {
      return `they return conflicting types "${typeRefToString(a.def.type)}" and "${typeRefToString(b.def.type)}"`
    }
    if (a.node.selectionSet && b.node.selectionSet) {
      const returnA = a.def ? context.schema.getType(namedTypeOf(a.def.type)) : undefined
      const returnB = b.def ? context.schema.getType(namedTypeOf(b.def.type)) : undefined
      const left: Collected = new Map()
      const right: Collected = new Map()
      collect(isCompositeType(returnA) ? returnA : undefined, a.node.selectionSet, left, new Set())
      collect(isCompositeType(returnB) ? returnB : undefined, b.node.selectionSet, right, new Set())
      for (const [key, leftEntries] of left) {
        const rightEntries = right.get(key)
        if (!rightEntries) continue
        for (const x of leftEntries) {
          for (const y of rightEntries) {
            const nested = compare(x, y, exclusive)
            if (nested) return `subfields "${key}" conflict because ${nested}`
          }
        }
      }
    }
    return undefined
  }

  const compare = (a: Entry, b: Entry, exclusiveAbove: boolean): string | undefined => {
    if (a.node === b.node) return undefined
    const key = `${idOf(a.node)}:${idOf(b.node)}:${exclusiveAbove ? 1 : 0}`
    if (compared.has(key)) return undefined
    compared.add(key)
    return conflictOf(a, b, exclusiveAbove)
  }

  const reported = new Set<string>()
  for (const scope of context.scopes) {
    for (const { node: set, type } of scope.sets) {
      const collected: Collected = new Map()
      collect(type, set, collected, new Set())
      for (const [key, entries] of collected) {
        for (let i = 0; i < entries.length; i++) {
          for (let j = i + 1; j < entries.length; j++) {
            const reason = compare(entries[i]!, entries[j]!, false)
            if (!reason) continue
            const id = `${idOf(entries[i]!.node)}:${idOf(entries[j]!.node)}`
            if (reported.has(id)) continue
            reported.add(id)
            context.report(
              section,
              `Fields "${key}" conflict because ${reason}. Use different aliases on the fields to fetch both if this was intentional.`,
              [entries[i]!.node, entries[j]!.node],
            )
          }
        }
      }
    }
  }
}

function typesConflict(context: ValidationContext, a: TypeRef, b: TypeRef): boolean {
  if (a.kind === "nonNull" || b.kind === "nonNull") {
    return a.kind === "nonNull" && b.kind === "nonNull" ? typesConflict(context, a.of, b.of) : true
  }
  if (a.kind === "list" || b.kind === "list") {
    return a.kind === "list" && b.kind === "list" ? typesConflict(context, a.of, b.of) : true
  }
  const typeA = context.schema.getType(a.name)
  const typeB = context.schema.getType(b.name)
  if (typeA?.kind === "scalar" || typeA?.kind === "enum" || typeB?.kind === "scalar" || typeB?.kind === "enum") {
    return a.name !== b.name
  }
  return false
}

function sameArguments(a: ReadonlyArray<ArgumentNode>, b: ReadonlyArray<ArgumentNode>): boolean {
  if (a.length !== b.length) return false
  const values = new Map(b.map((argument) => [argument.name.value, printValue(argument.value)]))
  return a.every((argument) => values.get(argument.name.value) === printValue(argument.value))
}
