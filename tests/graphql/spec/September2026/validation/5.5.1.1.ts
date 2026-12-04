import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 150: fragments with different names",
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
      name: "Counter Example № 151: two fragments with the same name",
      source: `{
  dog {
    ...fragmentOne
  }
}

fragment fragmentOne on Dog {
  name
}

fragment fragmentOne on Dog {
  owner {
    name
  }
}
`,
      errors: [
        {
          message: 'There can be only one fragment named "fragmentOne".',
          at: [
            ["fragmentOne", 2],
            ["fragmentOne", 3],
          ],
        },
      ],
    },
  ],
} satisfies RuleCases
