import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 150: every spread has a definition",
      source: `{
  dog {
    ...fragmentOne
  }
}

fragment fragmentOne on Dog {
  name
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 157: a spread without a definition",
      source: `{
  dog {
    ...undefinedFragment
  }
}
`,
      errors: [{ message: 'Unknown fragment "undefinedFragment".', at: ["undefinedFragment"] }],
    },
  ],
} satisfies RuleCases
