import type { FragmentDefinitionNode, FragmentSpreadNode } from "../ast.ts"
import type { ValidationContext } from "../validation-context.ts"

export const section = "5.5.2.2"

export function check(context: ValidationContext): void {
  const visited = new Set<string>()
  const path: FragmentSpreadNode[] = []
  const indexByName = new Map<string, number>()

  const detect = (fragment: FragmentDefinitionNode) => {
    if (visited.has(fragment.name.value)) return
    visited.add(fragment.name.value)
    const spreads = context.scopeOf(fragment).spreads
    if (spreads.length === 0) return
    indexByName.set(fragment.name.value, path.length)
    for (const { node: spread } of spreads) {
      const name = spread.name.value
      const index = indexByName.get(name)
      path.push(spread)
      if (index === undefined) {
        const next = context.fragment(name)
        if (next) detect(next)
      } else {
        const cycle = path.slice(index)
        const via = cycle.slice(0, -1).map((node) => `"${node.name.value}"`)
        context.report(
          section,
          `Cannot spread fragment "${name}" within itself${via.length > 0 ? ` via ${via.join(", ")}` : ""}.`,
          cycle,
        )
      }
      path.pop()
    }
    indexByName.delete(fragment.name.value)
  }

  for (const fragment of context.fragments) detect(fragment)
}
