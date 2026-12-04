import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 152: fragments on existing types",
      source: `fragment correctType on Dog {
  name
}

fragment inlineFragment on Dog {
  ... on Dog {
    name
  }
}

fragment inlineFragment2 on Dog {
  ... @include(if: true) {
    name
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 153: fragments on a type the schema does not have",
      source: `fragment notOnExistingType on NotInSchema {
  name
}

fragment inlineNotExistingType on Dog {
  ... on NotInSchema {
    name
  }
}
`,
      errors: [
        { message: 'Unknown type "NotInSchema".', at: ["NotInSchema {\n  name"] },
        { message: 'Unknown type "NotInSchema".', at: [["NotInSchema", 2]] },
      ],
    },
    {
      name: "suggestions on name the closest types",
      options: { suggestions: true },
      source: `fragment f on Doge {
  name
}
`,
      errors: [{ message: 'Unknown type "Doge". Did you mean "Dog"?', at: ["Doge"] }],
    },
    {
      name: "suggestions off name no type the client did not write",
      source: `fragment f on Doge {
  name
}
`,
      errors: [{ message: 'Unknown type "Doge".', at: ["Doge"] }],
    },
  ],
} satisfies RuleCases
