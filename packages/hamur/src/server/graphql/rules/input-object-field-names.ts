import { didYouMean, forEachObjectValue, type ValidationContext } from "../validation-context.ts"

export const section = "5.6.2"

export function check(context: ValidationContext): void {
  for (const scope of context.scopes) {
    for (const root of scope.values) {
      forEachObjectValue(context.schema, root.node, root.type, (value, expected) => {
        if (!expected) return
        for (const field of value.fields) {
          const name = field.name.value
          if (expected.fields.has(name)) continue
          context.report(
            section,
            `Field "${name}" is not defined by type "${expected.name}".${didYouMean(context, name, expected.fields.keys())}`,
            [field],
          )
        }
      })
    }
  }
}
