import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 154: fragments on an object, an interface and a union",
      source: `fragment fragOnObject on Dog {
  name
}

fragment fragOnInterface on Pet {
  name
}

fragment fragOnUnion on CatOrDog {
  ... on Dog {
    name
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 155: fragments on scalars",
      source: `fragment fragOnScalar on Int {
  something
}

fragment inlineFragOnScalar on Dog {
  ... on Boolean {
    somethingElse
  }
}
`,
      errors: [
        { message: 'Fragment "fragOnScalar" cannot condition on non composite type "Int".', at: ["Int {"] },
        { message: 'Fragment cannot condition on non composite type "Boolean".', at: ["Boolean {"] },
      ],
    },
  ],
} satisfies RuleCases
