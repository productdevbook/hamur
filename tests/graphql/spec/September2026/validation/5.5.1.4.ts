import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 150: both fragments are spread",
      source: `{
  dog {
    ...fragmentOne
    ...fragmentTwo
  }
}

fragment fragmentOne on Dog {
  name
}

fragment fragmentTwo on Dog {
  owner {
    name
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 156: a fragment nobody spreads",
      source: `fragment nameFragment on Dog { # unused
  name
}

{
  dog {
    name
  }
}
`,
      errors: [{ message: 'Fragment "nameFragment" is never used.', at: ["fragment nameFragment"] }],
    },
  ],
} satisfies RuleCases
