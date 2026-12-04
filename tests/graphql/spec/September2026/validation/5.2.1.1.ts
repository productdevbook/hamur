import type { RuleCases } from "./types.ts"

const schema = `type Query {
  hello: String
}
`

export default {
  valid: [
    {
      name: "Example № 110: a query against a schema with a query root",
      schema,
      source: `query helloQuery {
  hello
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 111: a mutation against a schema without a mutation root",
      schema,
      source: `mutation goodbyeMutation {
  goodbye
}
`,
      errors: [{ message: "Schema is not configured for mutations.", at: ["mutation goodbyeMutation"] }],
    },
    {
      name: "a subscription against a schema without a subscription root (derived from the formal specification)",
      schema,
      source: `subscription sub {
  hello
}
`,
      errors: [{ message: "Schema is not configured for subscriptions.", at: ["subscription sub"] }],
    },
  ],
} satisfies RuleCases
