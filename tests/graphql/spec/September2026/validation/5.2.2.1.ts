import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 112: two operations with different names",
      source: `query getDogName {
  dog {
    name
  }
}

query getOwnerName {
  dog {
    owner {
      name
    }
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 113: two operations with the same name",
      source: `query getName {
  dog {
    name
  }
}

query getName {
  dog {
    owner {
      name
    }
  }
}
`,
      errors: [{ message: 'There can be only one operation named "getName".', at: ["getName", ["getName", 2]] }],
    },
    {
      name: "Counter Example № 114: the same name for a query and a mutation",
      source: `query dogOperation {
  dog {
    name
  }
}

mutation dogOperation {
  mutateDog {
    id
  }
}
`,
      errors: [
        { message: 'There can be only one operation named "dogOperation".', at: ["dogOperation", ["dogOperation", 2]] },
      ],
    },
  ],
} satisfies RuleCases
