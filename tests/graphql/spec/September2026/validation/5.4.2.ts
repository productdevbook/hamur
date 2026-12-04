import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 145: argument order does not matter (derived: two distinct names)",
      source: `fragment multipleArgs on Arguments {
  multipleRequirements(x: 1, y: 2)
}
`,
    },
  ],
  invalid: [
    {
      name: "a field argument given twice (derived from the formal specification)",
      source: `fragment duplicate on Arguments {
  multipleRequirements(x: 1, x: 2, y: 3)
}
`,
      errors: [{ message: 'There can be only one argument named "x".', at: ["x: 1", "x: 2"] }],
    },
    {
      name: "a directive argument given twice (derived from the formal specification)",
      source: `fragment duplicate on Dog {
  name @include(if: true, if: false)
}
`,
      errors: [{ message: 'There can be only one argument named "if".', at: ["if: true", "if: false"] }],
    },
  ],
} satisfies RuleCases
