import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 177: @skip once per location",
      source: `query ($foo: Boolean = true, $bar: Boolean = false) {
  field @skip(if: $foo) {
    subfieldA
  }
  field @skip(if: $bar) {
    subfieldB
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 176: a non-repeatable directive twice on a field",
      source: `query ($foo: Boolean = true, $bar: Boolean = false) {
  field @skip(if: $foo) @skip(if: $bar)
}
`,
      errors: [
        {
          message: 'The directive "@skip" can only be used once at this location.',
          at: ["@skip(if: $foo)", "@skip(if: $bar)"],
        },
      ],
    },
  ],
} satisfies RuleCases
