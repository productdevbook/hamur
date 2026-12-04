import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "a directive the schema defines (derived from the formal specification)",
      source: `{
  dog {
    name @include(if: true)
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "a directive the schema does not define (derived from the formal specification)",
      source: `{
  dog {
    name @shout
  }
}
`,
      errors: [{ message: 'Unknown directive "@shout".', at: ["@shout"] }],
    },
  ],
} satisfies RuleCases
