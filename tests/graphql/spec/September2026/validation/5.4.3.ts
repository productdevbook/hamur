import type { RuleCases } from "./types.ts"

export default {
  valid: [
    {
      name: "Example № 146: required arguments provided",
      source: `fragment goodBooleanArg on Arguments {
  booleanArgField(booleanArg: true)
}

fragment goodNonNullArg on Arguments {
  nonNullBooleanArgField(nonNullBooleanArg: true)
}
`,
    },
    {
      name: "Example № 147: an optional argument may be omitted",
      source: `fragment goodBooleanArgDefault on Arguments {
  booleanArgField
}
`,
    },
    {
      name: "Example № 145: arguments in any order",
      source: `fragment multipleArgs on Arguments {
  multipleRequirements(x: 1, y: 2)
}

fragment multipleArgsReverseOrder on Arguments {
  multipleRequirements(y: 2, x: 1)
}
`,
    },
  ],
  invalid: [
    {
      name: "Counter Example № 148: a required argument is missing",
      source: `fragment missingRequiredArg on Arguments {
  nonNullBooleanArgField
}
`,
      errors: [
        {
          message:
            'Field "Arguments.nonNullBooleanArgField" argument "nonNullBooleanArg" of type "Boolean!" is required, but it was not provided.',
          at: ["nonNullBooleanArgField"],
        },
      ],
    },
    {
      name: "Counter Example № 149: a required argument is null",
      source: `fragment missingRequiredArg on Arguments {
  nonNullBooleanArgField(nonNullBooleanArg: null)
}
`,
      errors: [
        {
          message:
            'Field "Arguments.nonNullBooleanArgField" argument "nonNullBooleanArg" of type "Boolean!" must not be null.',
          at: ["null"],
        },
      ],
    },
    {
      name: "a required directive argument is missing (derived from the formal specification)",
      source: `fragment missing on Dog {
  name @include
}
`,
      errors: [
        {
          message: 'Directive "@include" argument "if" of type "Boolean!" is required, but it was not provided.',
          at: ["@include"],
        },
      ],
    },
  ],
} satisfies RuleCases
