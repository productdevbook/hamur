import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "input fields with different names (derived from Example № 174)",
      source: `{
  field(arg: { field: true, other: false })
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 174: the same input field twice",
      source: `{
  field(arg: { field: true, field: false })
}
`,
      errors: [{ message: 'There can be only one input field named "field".', at: ["field: true", "field: false"] }],
    },
  ],
} satisfies RuleCases
