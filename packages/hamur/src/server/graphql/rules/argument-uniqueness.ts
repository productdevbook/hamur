import type { ArgumentNode } from "../ast.ts"
import type { ValidationContext } from "../validation-context.ts"

export const section = "5.4.2"

export function check(context: ValidationContext): void {
  const unique = (argumentsList: ReadonlyArray<ArgumentNode>) => {
    const seen = new Map<string, ArgumentNode>()
    for (const argument of argumentsList) {
      const first = seen.get(argument.name.value)
      if (first)
        context.report(section, `There can be only one argument named "${argument.name.value}".`, [first, argument])
      else seen.set(argument.name.value, argument)
    }
  }
  for (const scope of context.scopes) {
    for (const { node } of scope.fields) unique(node.arguments)
    for (const { node } of scope.directives) unique(node.arguments)
  }
}
