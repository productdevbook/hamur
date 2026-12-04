import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 124: a field defined on the interface",
      source: `fragment interfaceFieldSelection on Pet {
  name
}
`,
    },
    {
      name: "Example № 126: __typename on a union and fields through fragments",
      source: `fragment inDirectFieldSelectionOnUnion on CatOrDog {
  __typename
  ... on Pet {
    name
  }
  ... on Dog {
    barkVolume
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 123: fields that are not defined, one of them aliased",
      source: `fragment fieldNotDefined on Dog {
  meowVolume
}

fragment aliasedLyingFieldTargetNotDefined on Dog {
  barkVolume: kawVolume
}
`,
      errors: [
        { message: 'Cannot query field "meowVolume" on type "Dog".', at: ["meowVolume"] },
        { message: 'Cannot query field "kawVolume" on type "Dog".', at: ["barkVolume: kawVolume"] },
      ],
    },
    {
      name: "Counter Example № 125: a field defined only on implementers",
      source: `fragment definedOnImplementersButNotInterface on Pet {
  nickname
}
`,
      errors: [{ message: 'Cannot query field "nickname" on type "Pet".', at: ["nickname"] }],
    },
    {
      name: "Counter Example № 127: fields selected directly on a union",
      source: `fragment directFieldSelectionOnUnion on CatOrDog {
  name
  barkVolume
}
`,
      errors: [
        { message: 'Cannot query field "name" on type "CatOrDog".', at: ["name"] },
        { message: 'Cannot query field "barkVolume" on type "CatOrDog".', at: ["barkVolume"] },
      ],
    },
    {
      name: "suggestions on name the closest fields",
      options: { suggestions: true },
      source: `{
  dog {
    nicknam
  }
}
`,
      errors: [{ message: 'Cannot query field "nicknam" on type "Dog". Did you mean "nickname"?', at: ["nicknam"] }],
    },
    {
      name: "suggestions off name no field the client did not write",
      source: `{
  dog {
    nicknam
  }
}
`,
      errors: [{ message: 'Cannot query field "nicknam" on type "Dog".', at: ["nicknam"] }],
    },
    {
      name: "__schema with introspection off",
      source: `{
  __schema {
    queryType {
      name
    }
  }
}
`,
      errors: [
        {
          message: "GraphQL introspection is not allowed, but the query contains __schema or __type.",
          at: ["__schema"],
          code: "INTROSPECTION_DISABLED",
        },
      ],
    },
  ],
} satisfies RuleCases
