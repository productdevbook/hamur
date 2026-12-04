import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 110: only executable definitions",
      source: `query helloQuery {
  hello
}

fragment F on Dog {
  name
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 108: a type extension in an executable document",
      source: `query getDogName {
  dog {
    name
    color
  }
}

extend type Dog {
  color: String
}
`,
      errors: [{ message: 'The "Dog" definition is not executable.', at: ["extend type Dog"] }],
    },
    {
      name: "a schema definition and a type definition (derived from the formal specification)",
      source: `schema { query: Query }

type Extra {
  a: Int
}
`,
      errors: [
        { message: "The schema definition is not executable.", at: ["schema {"] },
        { message: 'The "Extra" definition is not executable.', at: ["type Extra"] },
      ],
    },
  ],
} satisfies RuleCases
