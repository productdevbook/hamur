import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 115: a lone anonymous operation",
      source: `{
  dog {
    name
  }
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 116: an anonymous operation next to a named one",
      source: `{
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
      errors: [{ message: "This anonymous operation must be the only defined operation.", at: ["{\n  dog"] }],
    },
    {
      name: "two anonymous operations (derived from the formal specification)",
      source: `{ dog { name } }
{ dog { nickname } }
`,
      errors: [
        { message: "This anonymous operation must be the only defined operation.", at: ["{ dog { name"] },
        { message: "This anonymous operation must be the only defined operation.", at: ["{ dog { nickname"] },
      ],
    },
  ],
} satisfies RuleCases
