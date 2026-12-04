import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "@skip on a field, a spread and an inline fragment",
      source: `query ($foo: Boolean = true) {
  dog @skip(if: $foo) {
    ...F @skip(if: $foo)
    ... @skip(if: $foo) {
      name
    }
  }
}

fragment F on Dog {
  name
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 175: @skip on a query",
      source: `query @skip(if: $foo) {
  field
}
`,
      errors: [{ message: 'Directive "@skip" may not be used on QUERY.', at: ["@skip"] }],
    },
    {
      name: "@include on a fragment definition (derived from the formal specification)",
      source: `fragment F on Dog @include(if: true) {
  name
}
`,
      errors: [{ message: 'Directive "@include" may not be used on FRAGMENT_DEFINITION.', at: ["@include"] }],
    },
  ],
} satisfies RuleCases
