import { didYouMean, type ValidationContext } from "../validation-context.ts"

export const section = "5.4.1"

export function check(context: ValidationContext): void {
  for (const scope of context.scopes) {
    for (const { node, parentType, def } of scope.fields) {
      if (!def || !parentType) continue
      for (const argument of node.arguments) {
        const name = argument.name.value
        if (def.args.has(name)) continue
        context.report(
          section,
          `Unknown argument "${name}" on field "${parentType.name}.${node.name.value}".${didYouMean(context, name, def.args.keys())}`,
          [argument],
        )
      }
    }
    for (const { node, def } of scope.directives) {
      if (!def) continue
      for (const argument of node.arguments) {
        const name = argument.name.value
        if (def.args.has(name)) continue
        context.report(
          section,
          `Unknown argument "${name}" on directive "@${def.name}".${didYouMean(context, name, def.args.keys())}`,
          [argument],
        )
      }
    }
  }
}
